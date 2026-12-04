const LH = Object.freeze({tz:'Asia/Kolkata', settings:'Office_Settings', statuses:['Pending','Confirmed','Rejected','Cancelled','Completed','Expired'], headers:['S.No','Date','Time','Name','Phone','Email','Reason','Status','Appointment_ID','End_Time','Requested_At','Expires_At','Saved_Status','Updated_At','Notification_State'], months:['January','February','March','April','May','June','July','August','September','October','November','December']});
function configureDatabase(){
  const props = PropertiesService.getScriptProperties();
  const spreadsheetId = props.getProperty('LH_DB_ID') || '';
  const advocateEmail = props.getProperty('LH_EMAIL') || '';
  if(!/^[\w-]{20,}$/.test(spreadsheetId)||spreadsheetId.includes('PASTE_')||!/^\S+@[^\s@]+\.[^\s@]+$/.test(advocateEmail)) throw Error('Enter spreadsheet ID and office email first.');
  const db=SpreadsheetApp.openById(spreadsheetId);
  PropertiesService.getScriptProperties().setProperties({LH_DB_ID:db.getId(),LH_EMAIL:advocateEmail});
  console.log('Connected: '+db.getName());
}
