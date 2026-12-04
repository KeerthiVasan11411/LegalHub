// Local simulation only. No network calls, emails or persistent personal data.
export function createDemoApi(clock = () => new Date()) {
  const bookings = [];
  const dayKey = d => d.toISOString().slice(0, 10);
  const time = m => `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`;
  function availability() {
    const now = clock().getTime();
    const ist = new Date(now + 330 * 60000);
    const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
    const days = Array.from({length:30}, (_,i) => {
      const d = new Date(today + i * 86400000), date = dayKey(d), slots = [];
      if(d.getUTCDay() !== 0) for(const [from,to] of [[540,780],[960,1140]]) for(let m=from;m<to;m+=30) {
        const start = time(m), at = +d + (m-330)*60000;
        slots.push({start,end:time(m+30),available:at>now && !bookings.some(b=>b.date===date && b.start===start && b.expires>now)});
      }
      return {date,slots,availableCount:slots.filter(s=>s.available).length};
    });
    return {ok:true,timezone:'Asia/Kolkata',duration:30,days};
  }
  return async function demoApi(action,p) {
    if(action==='health') return {ok:true,service:'LegalHub Demo'};
    if(action==='availability') return availability();
    if(action!=='book') return {ok:false,code:'UNKNOWN_ACTION'};
    if(!p || p.consent!==true || p.website!=='' || typeof p.name!=='string' || p.name.trim().length<2 || !/^[\p{L}\p{M} .’'\-]+$/u.test(p.name) || !/^[6-9]\d{9}$/.test(p.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email) || typeof p.reason!=='string' || p.reason.trim().length<3 || p.reason.length>300) return {ok:false,code:'INVALID_INPUT'};
    const slot=availability().days.find(d=>d.date===p.date)?.slots.find(s=>s.start===p.start && s.available);
    if(!slot) return {ok:false,code:'BOOKING_CONFLICT'};
    const now=clock().getTime(), expires=Math.min(now+86400000,Date.parse(`${p.date}T${p.start}:00+05:30`));
    const id=`DEMO-${bookings.length+1}`;
    // Retain only slot and expiry, never submitted identity or reason.
    bookings.push({date:p.date,start:p.start,expires});
    return {ok:true,id,status:'Pending',date:p.date,start:p.start,end:slot.end,expiresAt:new Date(expires).toISOString()};
  };
}
