// Security settings: change hostname before public launch.
function securityCheck_(p, client) {
    const unavailable = () => apiError_(
        'SECURITY_UNAVAILABLE',
        'Security temporarily unavailable'
    );

    const rejected = () => apiError_(
        'SECURITY_REJECTED',
        'Verification failed'
    );

    if (!p || typeof p !== 'object' || p.website !== '') {
        return rejected();
    }

    if (
        typeof p.turnstileToken !== 'string' ||
        !p.turnstileToken.trim() ||
        p.turnstileToken.length > 2048
    ) {
        return apiError_(
            'CAPTCHA_REQUIRED',
            'Security verification required'
        );
    }

    let verification;

    try {
        const props = PropertiesService.getScriptProperties();

        const secret = props.getProperty(
            'TURNSTILE_SECRET_KEY'
        );

        const hosts = (
            props.getProperty('TURNSTILE_HOSTNAMES') || ''
        )
            .split(',')
            .map(s => s.trim().toLowerCase())
            .filter(Boolean);

        if (!secret || !secret.trim() || !hosts.length) {
            return unavailable();
        }

        const response = UrlFetchApp.fetch(
            'https://challenges.cloudflare.com/turnstile/v0/siteverify',
            {
                method: 'post',
                payload: {
                    secret: secret,
                    response: p.turnstileToken
                },
                muteHttpExceptions: true
            }
        );

        if (response.getResponseCode() !== 200) {
            return unavailable();
        }

        verification = JSON.parse(
            response.getContentText()
        );

        if (
            !verification ||
            typeof verification !== 'object' ||
            Array.isArray(verification) ||
            typeof verification.success !== 'boolean'
        ) {
            return unavailable();
        }

        if (verification.success !== true) {
            return rejected();
        }

        if (
            typeof verification.hostname !== 'string' ||
            !hosts.includes(
                verification.hostname.trim().toLowerCase()
            ) ||
            verification.action !== 'book'
        ) {
            return rejected();
        }

    } catch (error) {
        return unavailable();
    }

    return securityRate_(client);
}

// Persistent bounded counters, serialized across requests. Daily limit counts attempts, not just successes.
function securityRate_(client) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000)) return apiError_('SECURITY_UNAVAILABLE','Security temporarily unavailable');
  try {
    const props=PropertiesService.getScriptProperties(), now=Date.now();
    const day=Utilities.formatDate(new Date(now),'Asia/Kolkata','yyyy-MM-dd');
    const key='LH_SECURITY_COUNTERS';
    let state=JSON.parse(props.getProperty(key)||'null');
    if(!state||state.day!==day) state={day,total:0,ids:{}};
    const hash=s=>Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s)).slice(0,22);
    const ids=[hash('phone:'+client.phone),hash('email:'+client.email)];
    if(state.total>=60) return apiError_('RATE_LIMIT','Daily booking request limit reached');
    const records=ids.map(id=>state.ids[id]||{n:0,t:[]});
    for(const r of records){r.t=r.t.filter(t=>now-t<900000);if(r.n>=5||r.t.length>=3)return apiError_('RATE_LIMIT','Too many booking attempts');}
    ids.forEach((id,i)=>{const r=records[i];r.n++;r.t.push(now);state.ids[id]=r;});
    state.total++;
    props.setProperty(key,JSON.stringify(state));
    return null;
  } catch(e){return apiError_('SECURITY_UNAVAILABLE','Security temporarily unavailable');} finally{lock.releaseLock();}
}
function testSecurityEngine(){
 const a=(v,n)=>{if(!v)throw Error('FAIL: '+n);console.log('PASS: '+n);};
 a(securityCheck_({website:'bot'},{}).code==='SECURITY_REJECTED','Honeypot');
 a(securityCheck_({website:''},{}).code==='CAPTCHA_REQUIRED','Missing token');
 a(securityCheck_({website:'',turnstileToken:'x'.repeat(2049)},{}).code==='CAPTCHA_REQUIRED','Oversized token');
 console.log('ALL 3 LOCAL SECURITY TESTS PASSED');
}
