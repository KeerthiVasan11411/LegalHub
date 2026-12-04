// Internal booking entry point. Future doPost calls submitAppointment_(payload).
function clientInput_(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid request');
 const field=(k,max)=>{if(typeof p[k]!=='string')throw Error('Invalid '+k);const v=p[k].trim();if(!v||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error('Invalid '+k);return v;};
 const name=field('name',100),email=field('email',150).toLowerCase(),phone=field('phone',25).replace(/[ ()-]/g,'').replace(/^\+91(?=\d{10}$)/,''),reason=field('reason',300),date=field('date',10),start=field('start',5);
 if(name.length<2||!/^[\p{L}\p{M} .’'\-]+$/u.test(name)||! /\p{L}/u.test(name))throw Error('Invalid name');
 if(!/^[6-9][0-9]{9}$/.test(phone))throw Error('Enter a 10-digit phone number');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Invalid email');
 if(reason.length<3)throw Error('Enter a brief reason');
 dayDate_(date);clockMinute_(start);if(p.consent!==true)throw Error('Consent required');
 return {name,email,phone,reason,date,start};
}
function sheetText_(v){return /^[=+\-@']/.test(v)?"'"+v:v;}
function duplicateRequest_(rows,p,now){return rows.some(r=>{if(!r[8])return false;const day=r[1] instanceof Date?dayKey_(r[1]):String(r[1]);return day===p.date&&(r[12]==='Confirmed'||(r[12]==='Pending'&&+r[11]>now))&&(String(r[4])===p.phone||String(r[5]).toLowerCase()===p.email);});}
function submitAppointment_(payload){const p=clientInput_(payload);return withLock_(()=>{
 const {slot,config}=requireAvailableSlot_(p.date,p.start);
 const rows=appointmentRowsForMonth_(database_(),monthName_(p.date));
 const now=new Date();if(duplicateRequest_(rows,p,+now))throw Error('An active request already exists for this date');
 const expiry=new Date(Math.min(+now+config.expiryHours*3600000,+dayDate_(p.date)+clockMinute_(p.start)*60000));
 if(+expiry<=+now)throw Error('Slot unavailable');
 const s=monthlySheet_(p.date),row=s.getLastRow()+1,id='LH-'+Utilities.getUuid();
 if(row>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),100);
 const serial=rows.reduce((m,r)=>Math.max(m,Number(r[0])||0),0)+1;
 s.getRange(row,2).setNumberFormat('dd-MM-yyyy');s.getRange(row,3,1,5).setNumberFormat('@');s.getRange(row,10).setNumberFormat('@');s.getRange(row,11,1,2).setNumberFormat('dd-MM-yyyy HH:mm:ss');s.getRange(row,14).setNumberFormat('dd-MM-yyyy HH:mm:ss');
 s.getRange(row,1,1,LH.headers.length).setValues([[serial,dayDate_(p.date),p.start,sheetText_(p.name),p.phone,sheetText_(p.email),sheetText_(p.reason),'Pending',id,slot.end,now,expiry,'Pending',now,JSON.stringify({ack:'Queued',office:'Queued'})]]);
 SpreadsheetApp.flush();
 try{enableStatusCell_(s,row);}catch(e){console.error('Status cell setup failed for '+id);}
 return {id,status:'Pending',date:p.date,start:p.start,end:slot.end,expiresAt:expiry.toISOString()};
 });}
function testBookingEngine(){const p={name:'Test Client',email:'test@example.com',phone:'9000000001',reason:'Civil consultation',date:'2026-12-07',start:'09:00',consent:true};const a=(v,n)=>{if(!v)throw Error('FAIL: '+n);console.log('PASS: '+n);};a(clientInput_(p).phone===p.phone,'Valid input');a(clientInput_({...p,name:'தமிழ்'}).name==='தமிழ்','Tamil name');for(const [key,value] of [['phone','123'],['email','invalid'],['date','2026-02-30'],['start','25:00'],['consent',false]]){let rejected=false;try{clientInput_({...p,[key]:value});}catch(e){rejected=true;}a(rejected,'Reject invalid '+key);}const r=Array(15).fill('');r[1]=p.date;r[4]=p.phone;r[5]=p.email;r[8]='TEST';r[11]=new Date(2000);r[12]='Pending';a(duplicateRequest_([r],p,1000),'Duplicate pending');a(!duplicateRequest_([r],p,2000),'Expired hold not duplicate');r[12]='Confirmed';a(duplicateRequest_([r],p,3000),'Confirmed duplicate');a(sheetText_('=1+1')==="'=1+1",'Formula escaping');console.log('ALL 11 BOOKING TESTS PASSED');}
