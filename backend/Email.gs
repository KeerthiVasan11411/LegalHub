function notificationState_(r){const q=JSON.parse(r[14]||'{}');if(!q||typeof q!=='object'||Array.isArray(q))throw Error('Invalid notification state');return q;}
function notificationMessage_(r,key){const t=rowTiming_(r),ref=String(r[8]),when=t.day+' '+String(r[2])+' IST',office=PropertiesService.getScriptProperties().getProperty('LH_EMAIL');const prefix='Reference: '+ref+'\nAppointment: '+when+'\n';if(key==='office')return {to:office,subject:'New appointment request',body:prefix+'Review the private office spreadsheet.'};if(key==='conflict')return {to:office,subject:'Appointment schedule conflict',body:prefix+'Existing appointment overlaps changed office hours or leave. Review manually.'};if(key==='ack')return {to:String(r[5]),subject:'Appointment request received',body:prefix+'Your request was received. This acknowledgement is not a confirmation.'};return {to:String(r[5]),subject:'Appointment '+key,body:prefix+'Appointment status update: '+key+'.'};}
const LH_MAIL_KEYS=['ack','Confirmed','Rejected','Cancelled','Expired','office','conflict'];
function mailEligible_(v,now){return v==='Queued'||!!(v&&((v.state==='Failed'&&v.attempts<5&&v.retryAt<=now)||(v.state==='Sending'&&v.until<=now&&v.attempts<5)));}
function mailCandidates_(target){return withLock_(()=>{const out=[];for(const s of monthlySheets_()){if(target&&target.sheet&&s.getName()!==target.sheet)continue;const rows=appointmentRowsForMonth_(database_(),s.getName());rows.forEach((r,i)=>{if(!r[8]||(target&&target.id&&r[8]!==target.id)||(target&&target.rows&&!target.rows.includes(i+2)))return;try{const q=notificationState_(r);LH_MAIL_KEYS.forEach((key,priority)=>{if(mailEligible_(q[key],Date.now()))out.push({sheet:s.getName(),row:i+2,id:r[8],key,priority,created:+r[10]||0});});}catch(e){console.error('Invalid mail queue row '+(i+2));}});}return out.sort((a,b)=>a.priority-b.priority||a.created-b.created);});}
function mailClaim_(c){return withLock_(()=>{const s=database_().getSheetByName(c.sheet);if(!s||c.row>s.getLastRow())return null;const r=s.getRange(c.row,1,1,15).getValues()[0];if(r[8]!==c.id)return null;const q=notificationState_(r),v=q[c.key];if(!mailEligible_(v,Date.now())||MailApp.getRemainingDailyQuota()<1)return null;const message=notificationMessage_(r,c.key),token=Utilities.getUuid(),attempts=(v.attempts||0)+1;q[c.key]={state:'Sending',token,attempts,until:Date.now()+600000};s.getRange(c.row,15).setValue(JSON.stringify(q));return {message,token,attempts};});}
function mailFinish_(c,claim,ok){withLock_(()=>{const s=database_().getSheetByName(c.sheet);if(!s)return;let row=c.row;let r=row<=s.getLastRow()?s.getRange(row,1,1,15).getValues()[0]:[];if(r[8]!==c.id){const match=s.getRange(2,9,Math.max(1,s.getLastRow()-1),1).createTextFinder(String(c.id)).matchEntireCell(true).findNext();if(!match)return;row=match.getRow();r=s.getRange(row,1,1,15).getValues()[0];}const q=notificationState_(r),v=q[c.key];if(!v||v.token!==claim.token)return;q[c.key]=ok?'Sent':{state:'Failed',attempts:claim.attempts,retryAt:Date.now()+Math.min(60,5*Math.pow(2,claim.attempts-1))*60000};s.getRange(row,15).setValue(JSON.stringify(q));});}
function processMailQueue_(target,maxAttempts,maxMs){const deadline=Date.now()+maxMs;let attempted=0;const candidates=mailCandidates_(target);const limit=Math.min(maxAttempts,MailApp.getRemainingDailyQuota(),candidates.length);for(const c of candidates){if(attempted>=limit||Date.now()>=deadline||MailApp.getRemainingDailyQuota()<1)break;try{const claim=mailClaim_(c);if(!claim)continue;attempted++;let ok=false;try{MailApp.sendEmail(claim.message.to,claim.message.subject,claim.message.body);ok=true;}catch(e){console.warn('Mail dispatch failed');}mailFinish_(c,claim,ok);}catch(e){console.error('Mail worker operation failed');}}return attempted;}
function tryImmediateMail_(target){try{processMailQueue_(target,2,8000);}catch(e){console.warn('Immediate mail deferred');}}
function emailQueueWorker(){processMailQueue_(null,40,40000);}
function testHybridEmailEngine(){const n=1000;const cases=[mailEligible_('Queued',n),!mailEligible_('Sent',n),mailEligible_({state:'Failed',attempts:1,retryAt:n},n),!mailEligible_({state:'Failed',attempts:5,retryAt:n},n),!mailEligible_({state:'Sending',attempts:1,until:n+1},n),mailEligible_({state:'Sending',attempts:1,until:n},n),!mailEligible_({state:'Failed',attempts:1,retryAt:n+1},n)];if(!cases.every(Boolean))throw Error('Queue eligibility test failed');console.log('ALL 7 QUEUE ELIGIBILITY TESTS PASSED');}


function inspectFailedNotifications() {
    const failures = withLock_(() => {
        const results = [];

        for (const sheet of monthlySheets_()) {
            const rows = appointmentRowsForMonth_(
                database_(),
                sheet.getName()
            );

            rows.forEach((r, i) => {
                if (!r[8]) return;

                try {
                    const queue = notificationState_(r);

                    LH_MAIL_KEYS.forEach(key => {
                        const item = queue[key];

                        if (!item || typeof item !== 'object') {
                            return;
                        }

                        const exhausted =
                            item.attempts >= 5 &&
                            (
                                item.state === 'Failed' ||
                                (
                                    item.state === 'Sending' &&
                                    item.until <= Date.now()
                                )
                            );

                        if (exhausted) {
                            results.push({
                                sheet: sheet.getName(),
                                row: i + 2,
                                reference: String(r[8]),
                                notification: key,
                                attempts: item.attempts,
                                state: item.state
                            });
                        }
                    });
                } catch (error) {
                    results.push({
                        sheet: sheet.getName(),
                        row: i + 2,
                        state: 'INVALID_QUEUE'
                    });
                }
            });
        }

        return results;
    });

    console.log(
        'PERMANENT NOTIFICATION FAILURES: ' +
        failures.length
    );

    console.log(JSON.stringify(failures, null, 2));

    return failures;
}
