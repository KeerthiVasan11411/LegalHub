const fs = require("node:fs");
const vm = require("node:vm");

let passed = 0;
let failed = 0;
let props;
let response;
let rows;
let fetchCalls;
let rateCalls;

const now = Date.now();

const sheet = {
    getName: () => "December-2026"
};

const context = vm.createContext({
    Date,
    console: {
        log: () => {},
        warn: () => {},
        error: () => {}
    },

    apiError_: (code,error) => ({
        ok:false,code,error
    }),

    PropertiesService: {
        getScriptProperties: () => ({
            getProperty: key => props.get(key) ?? null
        })
    },

    UrlFetchApp: {
        fetch: () => {
            fetchCalls++;
            return {
                getResponseCode: () => 200,
                getContentText: () => JSON.stringify(response)
            };
        }
    },

    withLock_: fn => fn(),
    monthlySheets_: () => [sheet],
    database_: () => ({}),
    appointmentRowsForMonth_: () => rows
});

for (const file of ["Security.gs","Email.gs"]) {
    vm.runInContext(
        fs.readFileSync("backend/"+file,"utf8"),
        context
    );
}

context.securityRate_ = () => {
    rateCalls++;
    return null;
};

const payload = {
    website:"",
    turnstileToken:"mock-token"
};

function reset() {
    props = new Map([
        ["TURNSTILE_SECRET_KEY","mock-secret"],
        ["TURNSTILE_HOSTNAMES","localhost"]
    ]);

    response = {
        success:true,
        hostname:"localhost",
        action:"book"
    };

    rows = [];
    fetchCalls = 0;
    rateCalls = 0;
}

function security(p=payload) {
    return context.securityCheck_(p,{});
}

function record(queue,id="TEST-001") {
    const r = Array(15).fill("");

    r[3] = "PRIVATE_NAME";
    r[4] = "PRIVATE_PHONE";
    r[5] = "PRIVATE_EMAIL";
    r[6] = "PRIVATE_REASON";
    r[8] = id;
    r[14] = JSON.stringify(queue);

    return r;
}

function test(name,fn) {
    reset();

    try {
        if (!fn()) throw Error("Assertion failed");
        console.log("PASS: "+name);
        passed++;
    } catch(e) {
        console.log("FAIL: "+name+" - "+e.message);
        failed++;
    }
}

console.log("\nFINAL SECURITY REFINEMENT TESTING");
console.log("========================================");

test("Null CAPTCHA response rejected",()=>{
    response=null;
    return security().code==="SECURITY_UNAVAILABLE";
});

test("Array CAPTCHA response rejected",()=>{
    response=[];
    return security().code==="SECURITY_UNAVAILABLE";
});

test("Missing success field rejected",()=>{
    response={};
    return security().code==="SECURITY_UNAVAILABLE";
});

test("Invalid success data type rejected",()=>{
    response.success="true";
    return security().code==="SECURITY_UNAVAILABLE";
});

test("Missing hostname configuration rejected",()=>{
    props.delete("TURNSTILE_HOSTNAMES");

    return security().code==="SECURITY_UNAVAILABLE"
        && fetchCalls===0;
});

test("Blank hostname configuration rejected",()=>{
    props.set("TURNSTILE_HOSTNAMES"," , , ");

    return security().code==="SECURITY_UNAVAILABLE"
        && fetchCalls===0;
});

test("Blank secret rejected",()=>{
    props.set("TURNSTILE_SECRET_KEY","   ");

    return security().code==="SECURITY_UNAVAILABLE"
        && fetchCalls===0;
});

test("Whitespace CAPTCHA token rejected",()=>{
    return security({
        website:"",
        turnstileToken:"   "
    }).code==="CAPTCHA_REQUIRED"
        && fetchCalls===0;
});

test("Multiple configured hostnames supported",()=>{
    props.set(
        "TURNSTILE_HOSTNAMES",
        "localhost, example.com"
    );

    response.hostname="example.com";

    return security()===null && rateCalls===1;
});

test("Invalid verification does not consume rate limit",()=>{
    response.success=false;

    return security().code==="SECURITY_REJECTED"
        && rateCalls===0;
});

test("Valid verification remains functional",()=>{
    return security()===null && rateCalls===1;
});

test("Healthy email queue reports no failures",()=>{
    rows=[record({
        ack:"Sent",
        office:"Queued"
    })];

    return context.inspectFailedNotifications()
        .length===0;
});

test("Permanent email failure detected",()=>{
    rows=[record({
        ack:{
            state:"Failed",
            attempts:5,
            retryAt:now
        }
    })];

    const result=context.inspectFailedNotifications();

    return result.length===1
        && result[0].notification==="ack"
        && result[0].attempts===5;
});

test("Retryable email failure excluded",()=>{
    rows=[record({
        ack:{
            state:"Failed",
            attempts:3,
            retryAt:now
        }
    })];

    return context.inspectFailedNotifications()
        .length===0;
});

test("Expired final worker claim detected",()=>{
    rows=[record({
        ack:{
            state:"Sending",
            attempts:5,
            until:now-1000
        }
    })];

    return context.inspectFailedNotifications()
        .length===1;
});

test("Active final worker claim excluded",()=>{
    rows=[record({
        ack:{
            state:"Sending",
            attempts:5,
            until:now+600000
        }
    })];

    return context.inspectFailedNotifications()
        .length===0;
});

test("Invalid notification queue detected",()=>{
    const r=record({});
    r[14]="invalid-json";
    rows=[r];

    const result=context.inspectFailedNotifications();

    return result.length===1
        && result[0].state==="INVALID_QUEUE";
});

test("Diagnostic excludes private client information",()=>{
    rows=[record({
        ack:{
            state:"Failed",
            attempts:5
        }
    })];

    const result=JSON.stringify(
        context.inspectFailedNotifications()
    );

    return !result.includes("PRIVATE_");
});

test("Diagnostic does not modify appointment records",()=>{
    rows=[record({
        ack:{
            state:"Failed",
            attempts:5
        }
    })];

    const before=JSON.stringify(rows);

    context.inspectFailedNotifications();

    return before===JSON.stringify(rows);
});

console.log("\n========================================");
console.log("FINAL REFINEMENT TEST SUMMARY");
console.log("Total tests : "+(passed+failed));
console.log("Passed      : "+passed);
console.log("Failed      : "+failed);
console.log("========================================");

if(failed===0) {
    console.log("ALL 19 FINAL REFINEMENT TESTS PASSED");
} else {
    process.exitCode=1;
}