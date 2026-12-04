const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const store = new Map();
let now = Date.parse("2026-12-04T09:00:00+05:30");
let locked = false;
let lockAvailable = true;
let passed = 0;
let failed = 0;

class TestDate extends Date {
    constructor(...args) {
        super(...(args.length ? args : [now]));
    }
    static now() {
        return now;
    }
}

const context = vm.createContext({
    Date: TestDate,
    console,
    apiError_: (code, error) => ({ok:false, code, error}),

    PropertiesService: {
        getScriptProperties: () => ({
            getProperty: key => store.get(key) ?? null,
            setProperty: (key, value) => store.set(key, value)
        })
    },

    LockService: {
        getScriptLock: () => ({
            tryLock: () => {
                if (!lockAvailable || locked) return false;
                locked = true;
                return true;
            },
            releaseLock: () => { locked = false; }
        })
    },

    Utilities: {
        DigestAlgorithm: {SHA_256: "sha256"},
        computeDigest: (algorithm, value) =>
            crypto.createHash(algorithm).update(value).digest(),

        base64EncodeWebSafe: value =>
            Buffer.from(value).toString("base64url"),

        formatDate: date =>
            new Date(date.getTime() + 19800000)
                .toISOString().slice(0,10)
    }
});

vm.runInContext(
    fs.readFileSync("backend/Security.gs", "utf8"),
    context
);

function reset() {
    store.clear();
    locked = false;
    lockAvailable = true;
    now = Date.parse("2026-12-04T09:00:00+05:30");
}

function attempt(phone, email) {
    return context.securityRate_({phone, email});
}

function assert(name, condition) {
    if (condition) {
        console.log("PASS: " + name);
        passed++;
    } else {
        console.log("FAIL: " + name);
        failed++;
    }
}

const blocked = result => result?.code === "RATE_LIMIT";

console.log("\nLEGALHUB ADVANCED SECURITY TESTING");
console.log("========================================");

reset();

assert("First request accepted",
    attempt("9000000001","test1@example.com") === null);

assert("Second request accepted",
    attempt("9000000001","test1@example.com") === null);

assert("Third request accepted",
    attempt("9000000001","test1@example.com") === null);

assert("Fourth request blocked",
    blocked(attempt("9000000001","test1@example.com")));

reset();

for (let i=0; i<3; i++) {
    attempt("9000000001",`test${i}@example.com`);
}

assert("Phone limit across different emails",
    blocked(attempt("9000000001","other@example.com")));

reset();

for (let i=0; i<3; i++) {
    attempt(String(9000000000+i),"test@example.com");
}

assert("Email limit across different phones",
    blocked(attempt("9000000009","test@example.com")));

reset();

for (let i=0; i<3; i++) {
    attempt("9000000001","test@example.com");
}

now += 15 * 60 * 1000;

assert("15-minute window resets",
    attempt("9000000001","test@example.com") === null);

assert("Fifth daily attempt accepted",
    attempt("9000000001","test@example.com") === null);

assert("Sixth daily attempt blocked",
    blocked(attempt("9000000001","test@example.com")));

now += 24 * 60 * 60 * 1000;

assert("Daily limit resets on next day",
    attempt("9000000001","test@example.com") === null);

reset();

let allAccepted = true;

for (let i=0; i<60; i++) {
    if (attempt(
        String(9000000000+i),
        `global${i}@example.com`
    ) !== null) {
        allAccepted = false;
    }
}

assert("First 60 global attempts accepted", allAccepted);

assert("61st global attempt blocked",
    blocked(attempt("9000000099","extra@example.com")));

reset();

lockAvailable = false;

assert("Lock failure blocks request safely",
    attempt("9000000001","test@example.com")
        ?.code === "SECURITY_UNAVAILABLE");

reset();

store.set("LH_SECURITY_COUNTERS","invalid-json");

assert("Corrupted counters fail safely",
    attempt("9000000001","test@example.com")
        ?.code === "SECURITY_UNAVAILABLE");

reset();

for (let i=0; i<3; i++) {
    attempt("9000000001","test@example.com");
}

assert("Unrelated client remains unaffected",
    attempt("9000000002","other@example.com") === null);

assert("Script lock released correctly", !locked);

console.log("\n========================================");
console.log("ADVANCED SECURITY TEST SUMMARY");
console.log("Total tests : " + (passed + failed));
console.log("Passed      : " + passed);
console.log("Failed      : " + failed);
console.log("========================================");

if (failed === 0) {
    console.log("ALL 16 ADVANCED SECURITY TESTS PASSED");
} else {
    process.exitCode = 1;
}