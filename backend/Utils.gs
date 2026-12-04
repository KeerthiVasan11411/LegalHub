function withLock_(fn){const l=LockService.getScriptLock();l.waitLock(30000);try{return fn();}finally{try{SpreadsheetApp.flush();}finally{l.releaseLock();}}}
function header_(r){r.setFontWeight('bold').setBackground('#e6e6e6').setFontColor('#000000');}
function rule_(){return SpreadsheetApp.newDataValidation().setAllowInvalid(false);}
function formula_(r,f,help){r.setDataValidation(rule_().requireFormulaSatisfied(f).setHelpText(help).build());}
function protect_(s,ranges){const p=s.protect().setDescription('LegalHub managed protection');p.setUnprotectedRanges(ranges);const me=Session.getEffectiveUser();p.addEditor(me);const others=p.getEditors().filter(u=>u.getEmail()!==me.getEmail());if(others.length)p.removeEditors(others);if(p.canDomainEdit())p.setDomainEdit(false);}
function monthName_(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Invalid date');const d=new Date(day+'T00:00:00+05:30');if(!Number.isFinite(+d)||Utilities.formatDate(d,LH.tz,'yyyy-MM-dd')!==day)throw Error('Invalid date');return LH.months[Number(day.slice(5,7))-1]+'-'+day.slice(0,4);}
