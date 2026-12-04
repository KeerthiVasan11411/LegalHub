function initializeDatabase(){return withLock_(()=>{
 const db=database_();let s=db.getSheetByName(LH.settings);
 if(s){if(s.getRange('A1').getValue()!=='General Settings'||s.getRange('A9').getValue()!=='Working Hours'||s.getRange('A20').getValue()!=='Holidays and Leave')throw Error('Existing settings sheet has unexpected layout');console.log('Settings already exist; no values overwritten.');return;}
 db.setSpreadsheetTimeZone(LH.tz);db.setSpreadsheetLocale('en_IN');
 const blank=db.getSheets().find(x=>x.getLastRow()===0&&x.getLastColumn()===0);s=blank?blank.setName(LH.settings):db.insertSheet(LH.settings,0);
 s.getRange('A1').setValue('General Settings');s.getRange('A2:C6').setValues([['Setting','Value','Meaning'],['Appointment Duration (Minutes)',30,'Length of each new appointment'],['Advance Booking (Days)',30,'Booking window including today'],['Pending Expiry (Hours)',24,'Maximum pending hold for new requests'],['Same Day Booking','Yes','Allow requests for today']]);
 s.getRange('A9').setValue('Working Hours');s.getRange('A10:F10').setValues([['Day','Morning From','Morning To','Evening From','Evening To','Working Day']]);
 s.getRange('A11:F17').setValues(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((d,i)=>i===6?[d,'','','','','No']:[d,9/24,13/24,16/24,19/24,'Yes']));
 s.getRange('A20').setValue('Holidays and Leave');s.getRange('A21:E21').setValues([['Date','Leave Type','From','To','Reason']]);
 s.getRange('B11:E17').setNumberFormat('HH:mm');s.getRange('A22:A150').setNumberFormat('dd-MM-yyyy');s.getRange('C22:D150').setNumberFormat('HH:mm');s.getRange('B3:B5').setNumberFormat('0');
 ['A1:C1','A2:C2','A9:F9','A10:F10','A20:E20','A21:E21'].forEach(a=>header_(s.getRange(a)));[245,145,310,145,245,120].forEach((w,i)=>s.setColumnWidth(i+1,w));s.setFrozenRows(2);s.setHiddenGridlines(false);
 s.getRange('B3').setDataValidation(rule_().requireValueInList(['15','20','30','45','60'],true).build());formula_(s.getRange('B4'),'=AND(ISNUMBER(B4),B4=INT(B4),B4>=1,B4<=365)','Enter whole days 1–365');formula_(s.getRange('B5'),'=AND(ISNUMBER(B5),B5=INT(B5),B5>=1,B5<=168)','Enter whole hours 1–168');s.getRange('B6').setDataValidation(rule_().requireValueInList(['Yes','No'],true).build());
 s.getRange('F11:F17').setDataValidation(rule_().requireValueInList(['Yes','No'],true).build());
 for(let i=11;i<=17;i++){for(const c of ['B','C','D','E']){const x=c+i;const extra={B:`OR(C${i}="",${x}<C${i}),OR(D${i}="",${x}<D${i})`,C:`ISNUMBER(B${i}),${x}>B${i},OR(D${i}="",${x}<=D${i})`,D:`OR(C${i}="",${x}>=C${i}),OR(B${i}="",${x}>B${i}),OR(E${i}="",${x}<E${i})`,E:`ISNUMBER(D${i}),${x}>D${i}`}[c];formula_(s.getRange(x),`=OR(${x}="",AND($F${i}="Yes",ISNUMBER(${x}),${x}>=0,${x}<1,${extra}))`,'Enter valid time on a working day in chronological order');}}
 s.getRange('B22:B150').setDataValidation(rule_().requireValueInList(['Full Day','Partial Day'],true).build());
 formula_(s.getRange('A22:A150'),'=OR(A22="",AND(ISNUMBER(A22),A22=INT(A22),A22>=DATE(2020,1,1),A22<=DATE(2100,12,31)))','Enter a valid date');
 formula_(s.getRange('C22:C150'),'=OR(C22="",AND(ISNUMBER($A22),$B22="Partial Day",ISNUMBER(C22),C22>=0,C22<1,OR(D22="",C22<D22)))','Partial day start time');
 formula_(s.getRange('D22:D150'),'=OR(D22="",AND(ISNUMBER($A22),$B22="Partial Day",ISNUMBER(C22),ISNUMBER(D22),D22>C22,D22<1))','Partial day end time must follow start');
 s.getRange('F10').setNote('Clear session times before choosing No.');s.getRange('B21').setNote('Clear leave times before choosing Full Day. Partial Day requires both times.');
 protect_(s,[s.getRange('B3:B6'),s.getRange('B11:F17'),s.getRange('A22:E150')]);console.log('Office_Settings initialized successfully.');
 });}
function verifyDatabase(){const db=database_(),s=db.getSheetByName(LH.settings);if(!s)throw Error('Settings missing');console.log(JSON.stringify({spreadsheet:db.getName(),timezone:db.getSpreadsheetTimeZone(),sheets:db.getSheets().map(x=>x.getName()),settings:s.getRange('B3:B6').getValues().flat(),protected:s.getProtections(SpreadsheetApp.ProtectionType.SHEET).length>0}));}
