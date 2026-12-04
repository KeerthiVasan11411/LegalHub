const fs = require("node:fs");
const vm = require("node:vm");

let passed = 0;
let failed = 0;
let now = Date.now();
let quota = 100;
let sends = 0;
let bookings = 0;
let mailFailure = false;
let uuid = 0;
let row;
let props;
let fetchResponse;

class TestDate extends Date {
    constructor(...args) {
        super(...(args.length ? args : [now]));
    }
    static now() {
        return now;
    }
}

const sheet = {
    getName: () => "December-2026",
    getLastRow: () => 2,
    getRange: (r,c) => ({
        getValues: () => [row.slice()],
        setValue: value => {
            row[c-1] = value;
        }
    })
};

const context = vm.createContext({
    Date: TestDate,
    console: {
        log: () => {},
        warn: () => {},
        error: () => {}
    },

    PropertiesService: {
        getScriptProperties: () => ({
            getProperty: key => props.get(key) ?? null
        })
    },

    UrlFetchApp: {
        fetch: () => fetchResponse()
    },

    MailApp: {
        getRemainingDailyQuota: () => quota,
        sendEmail: () => {
            if (mailFailure) throw Error("Mail unavailable");
            sends++;
            quota--;
        }
    },

    Utilities: {
        getUuid: () => "claim-" + (++uuid)
    },

    withLock_: fn => fn(),

    database_: () => ({
        getSheetByName: () => sheet
    }),

    monthlySheets_: () => [sheet],
    appointmentRowsForMonth_: () => [row.slice()],

    rowTiming_: () => ({
        day: "2026-12-05"
    }),

    clientInput_: p => p,

    submitAppointment_: () => {
        bookings++;
        return {
            id: "TEST-001",
            status: "Pending"
        };
    }
});

for (const file of [
    "Security.gs",
    "Email.gs",
    "Main.gs"
]) {
    vm.runInContext(
        fs.readFileSync("backend/" + file, "utf8"),
        context,
        {filename:file}
    );
}

// Rate limiting was tested separately.
context.securityRate_ = () => null;

function reset() {
    now = Date.now();
    quota = 100;
    sends = 0;
    bookings = 0;
    mailFailure = false;

    props = new Map([
        ["TURNSTILE_SECRET_KEY","mock-secret"],
        ["TURNSTILE_HOSTNAMES","localhost"],
        ["LH_EMAIL","office@example.com"]
    ]);

    row = [
        1, "2026-12-05", "10:00",
        "Test Client", "9000000001",
        "client@example.com",
        "PRIVATE_REASON_TEST",
        "Pending", "TEST-001", "10:30",
        now, now+86400000,
        "Pending", now,
        JSON.stringify({ack:"Queued"})
    ];

    respond(200,{
        success:true,
        hostname:"localhost",
        action:"book"
    });
}

function respond(status,body) {
    fetchResponse = () => ({
        getResponseCode: () => status,
        getContentText: () => JSON.stringify(body)
    });
}

const payload = {
    name:"Test Client",
    phone:"9000000001",
    email:"client@example.com",
    website:"",
    turnstileToken:"mock-token"
};

function security() {
    return context.securityCheck_(payload,payload);
}

function queue() {
    return JSON.parse(row[14]);
}

function process() {
    return context.processMailQueue_(null,40,40000);
}

function api() {
    return context.apiPost_({
        parameter:{action:"book"},
        postData:{contents:JSON.stringify(payload)}
    });
}

function test(name,fn) {
    reset();

    try {
        if (!fn()) throw Error("Assertion failed");

        console.log("PASS: " + name);
        passed++;
    } catch(e) {
        console.log("FAIL: " + name + " - " + e.message);
        failed++;
    }
}

console.log("\nLEGALHUB FAILURE RECOVERY TESTING");
console.log("========================================");

test("Valid verification accepted", () =>
    security() === null
);

test("Cloudflare connection failure", () => {
    fetchResponse = () => {
        throw Error("Network unavailable");
    };
    return security().code === "SECURITY_UNAVAILABLE";
});

test("Cloudflare timeout", () => {
    fetchResponse = () => {
        throw Error("Request timeout");
    };
    return security().code === "SECURITY_UNAVAILABLE";
});

test("Cloudflare HTTP 503", () => {
    respond(503,{});
    return security().code === "SECURITY_UNAVAILABLE";
});

test("Malformed verification JSON", () => {
    fetchResponse = () => ({
        getResponseCode: () => 200,
        getContentText: () => "{invalid"
    });
    return security().code === "SECURITY_UNAVAILABLE";
});

test("Missing Turnstile secret", () => {
    props.delete("TURNSTILE_SECRET_KEY");
    return security().code === "SECURITY_UNAVAILABLE";
});

test("Incorrect hostname rejected", () => {
    respond(200,{
        success:true,
        hostname:"wrong.example.com",
        action:"book"
    });
    return security().code === "SECURITY_REJECTED";
});

test("Incorrect CAPTCHA action rejected", () => {
    respond(200,{
        success:true,
        hostname:"localhost",
        action:"login"
    });
    return security().code === "SECURITY_REJECTED";
});

test("Expired or duplicate token response rejected", () => {
    respond(200,{
        success:false,
        "error-codes":["timeout-or-duplicate"]
    });
    return security().code === "SECURITY_REJECTED";
});

test("Security failure prevents booking and email", () => {
    respond(503,{});
    const result = api();

    return result.ok === false &&
        bookings === 0 && sends === 0;
});

test("Email quota exhaustion preserves queue", () => {
    quota = 0;
    process();

    return sends === 0 &&
        queue().ack === "Queued";
});

test("Successful notification marked Sent", () => {
    process();
    return sends === 1 && queue().ack === "Sent";
});

test("Sent notification is not sent again", () => {
    process();
    process();
    return sends === 1;
});

test("Failed email scheduled for retry", () => {
    mailFailure = true;
    process();

    const q = queue().ack;

    return q.state === "Failed" &&
        q.attempts === 1 &&
        q.retryAt === now+300000;
});

test("Retry blocked before scheduled time", () => {
    mailFailure = true;
    process();
    mailFailure = false;

    now += 299999;
    process();

    return sends === 0 &&
        queue().ack.attempts === 1;
});

test("Failed email successfully retried", () => {
    mailFailure = true;
    process();

    now += 300000;
    mailFailure = false;
    process();

    return sends === 1 &&
        queue().ack === "Sent";
});

test("Maximum five attempts enforced", () => {
    mailFailure = true;

    for(let i=0;i<5;i++) {
        process();
        now += 3600000;
    }

    mailFailure = false;
    process();

    return sends === 0 &&
        queue().ack.state === "Failed" &&
        queue().ack.attempts === 5;
});

test("Second worker cannot claim active notification", () => {
    const c = context.mailCandidates_(null)[0];

    const first = context.mailClaim_(c);
    const second = context.mailClaim_(c);

    return first !== null && second === null;
});

test("Expired worker claim can be recovered", () => {
    const c = context.mailCandidates_(null)[0];
    const first = context.mailClaim_(c);

    now += 600001;

    const second = context.mailClaim_(c);

    return second !== null &&
        second.token !== first.token &&
        second.attempts === 2;
});

test("Stale worker cannot overwrite newer claim", () => {
    const c = context.mailCandidates_(null)[0];
    const first = context.mailClaim_(c);

    now += 600001;

    const second = context.mailClaim_(c);

    context.mailFinish_(c,first,true);

    return queue().ack.token === second.token &&
        queue().ack.state === "Sending";
});

test("Booking succeeds when email delivery fails", () => {
    mailFailure = true;

    const result = api();

    return result.ok === true &&
        bookings === 1 &&
        queue().ack.state === "Failed";
});

test("Booking succeeds when email quota is exhausted", () => {
    quota = 0;

    const result = api();

    return result.ok === true &&
        bookings === 1 &&
        queue().ack === "Queued";
});

test("Appointment reason excluded from all emails", () => {
    const keys = [
        "ack","office","Confirmed","Rejected",
        "Cancelled","Expired","conflict"
    ];

    return keys.every(key => {
        const m = context.notificationMessage_(row,key);

        return !JSON.stringify(m)
            .includes("PRIVATE_REASON_TEST");
    });
});

test("Office and client notification routing", () => {
    const office = context.notificationMessage_(row,"office");
    const client = context.notificationMessage_(row,"ack");

    return office.to === "office@example.com" &&
        client.to === "client@example.com";
});

console.log("\n========================================");
console.log("FAILURE RECOVERY TEST SUMMARY");
console.log("Total tests : " + (passed+failed));
console.log("Passed      : " + passed);
console.log("Failed      : " + failed);
console.log("========================================");

if(failed===0) {
    console.log("ALL 24 FAILURE RECOVERY TESTS PASSED");
} else {
    process.exitCode=1;
}