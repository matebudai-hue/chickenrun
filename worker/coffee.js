import { fields, cleanOrder } from './coffee-catalog.js';

const schema = [
  'CREATE TABLE IF NOT EXISTS cafe_room (code TEXT PRIMARY KEY, trainer TEXT NOT NULL, screen TEXT NOT NULL, projected TEXT, created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS cafe_seat (id TEXT PRIMARY KEY, room TEXT NOT NULL, tab INTEGER NOT NULL, role INTEGER NOT NULL, name TEXT NOT NULL, access TEXT NOT NULL, recovery TEXT, deadline INTEGER, draft TEXT, revision INTEGER DEFAULT 0, submitted INTEGER DEFAULT 0, UNIQUE(room,tab,role))'
];
let prepared;
const uuid = v => typeof v === 'string' && /^[a-f0-9-]{36}$/i.test(v);
const number = (v,max) => Number.isInteger(v) && v >= 0 && v <= max;
const seating = b => number(b.table,40) && b.table > 0 && number(b.role,2);
const fail = (status,message) => Object.assign(new Error(message), {status});
const guard = (condition,status,message) => {if (!condition) throw fail(status,message)};
const reply = (value,status=200) => Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
function participant(row,own=false) {
  const {id,tab:table,role,name,submitted,revision,draft} = row;
  return {id,table,role,name,submitted:!!submitted,...(own || submitted ? {order:JSON.parse(draft||'{}'),revision}: {})};
}
function ready(rows) { return rows.some(x=>x.role===0) && rows.some(x=>x.role===1) && rows.every(x=>x.submitted); }
export async function coffeeApi(req,db) {
  try {
    prepared ||= db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{prepared=null;throw e});
    await prepared;
    const [, , ,code,action='state'] = new URL(req.url).pathname.split('/');
    guard(/^[A-Z2-9]{6}$/.test(code),400,'Hibás szobakód.');
    const key=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
    const read=['state','seats'].includes(action);
    guard(req.method===(read?'GET':'POST'),405,'Hibás művelet.');
    const b=read ? {} : await req.json();
    const sql=(q,...args)=>db.prepare(q).bind(...args);
    if(action==='create'){
      guard(uuid(key)&&uuid(b.screen)&&b.screen!==key,400,'Hibás szobakulcs.');
      await sql('INSERT OR IGNORE INTO cafe_room(code,trainer,screen,created) VALUES(?,?,?,?)',code,key,b.screen,Date.now()).run();
    }
    const room=await sql('SELECT * FROM cafe_room WHERE code=?',code).first();
    guard(room,404,'Ez a tréning nem található. Olvasd be újra a QR-kódot.');
    const trainer=key===room.trainer, screen=key===room.screen;
    const rows=async()=> (await sql('SELECT * FROM cafe_seat WHERE room=? ORDER BY tab,role',code).all()).results;
    if(action==='create'){guard(trainer,409,'Foglalt szobakód.');return reply({code})}
    if(action==='seats')return reply({seats:(await rows()).map(x=>({table:x.tab,role:x.role}))});
    if(action==='join'){
      guard(uuid(key)&&uuid(b.id)&&seating(b)&&typeof b.name==='string'&&b.name.trim()&&b.name.length<=60,400,'Ellenőrizd a neved, az asztalt és a szerepet.');
      await sql('INSERT OR IGNORE INTO cafe_seat(id,room,tab,role,name,access) VALUES(?,?,?,?,?,?)',b.id,code,b.table,b.role,b.name.trim(),key).run();
    }
    if(action==='recover'){
      guard(uuid(key)&&typeof b.recovery==='string',400,'Hibás visszalépési kód.');
      const changed=await sql('UPDATE cafe_seat SET access=?,recovery=NULL,deadline=NULL WHERE room=? AND recovery=? AND deadline>? RETURNING id',key,code,b.recovery.toUpperCase(),Date.now()).first();
      if(!changed){guard(await sql('SELECT id FROM cafe_seat WHERE room=? AND access=?',code,key).first(),403,'A visszalépési kód hibás vagy lejárt.')}
    }
    if(trainer){
      if(action==='state')return reply({code,players:(await rows()).map(x=>participant(x)),projected:room.projected?JSON.parse(room.projected).table:null});
      if(action==='project'){
        let snapshot=null;
        if(b.table!==null){
          guard(seating({table:b.table,role:0}),400,'Érvénytelen asztal.');
          const seats=(await rows()).filter(x=>x.tab===b.table);
          guard(ready(seats),409,'Ez az asztal még nincs kész.');
          snapshot=JSON.stringify({table:b.table,players:seats.map(x=>participant(x))});
        }
        await sql('UPDATE cafe_room SET projected=? WHERE code=?',snapshot,code).run();return reply({ok:true});
      }
      if(action==='move'){
        guard(seating(b),400,'Hibás hely.');
        try { const r=await sql('UPDATE cafe_seat SET tab=?,role=? WHERE room=? AND id=?',b.table,b.role,code,b.id).run();guard(r.meta.changes,404,'Hiányzó résztvevő.');}
        catch(e){if(/unique/i.test(e.message))throw fail(409,'Ez a hely már foglalt.');throw e}
        return reply({ok:true});
      }
      if(action==='restore'){
        const recovery=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
        const r=await sql('UPDATE cafe_seat SET recovery=?,deadline=? WHERE room=? AND id=?',recovery,Date.now()+600000,code,b.id).run();
        guard(r.meta.changes,404,'Hiányzó résztvevő.');return reply({recovery});
      }
    }
    if(screen && action==='state')return reply({code,projection:JSON.parse(room.projected||'null')});
    const p=uuid(key)&&await sql('SELECT * FROM cafe_seat WHERE room=? AND access=?',code,key).first();
    guard(p,action==='join'?409:403,action==='join'?'Ezt a helyet már elfoglalták.':'Nincs hozzáférés ehhez a tréninghez.');
    if(['join','recover','state'].includes(action))return reply(participant(p,true));
    if(['draft','submit'].includes(action)){
      const order=cleanOrder(b.order||{});
      guard(order.drink && number(b.revision,2147483647),400,'Hiányos rendelés.');
      if(action==='submit')guard(Object.entries(fields(order)).every(([k,opts])=>opts.includes(order[k])),400,'A rendelés még hiányos.');
      await sql('UPDATE cafe_seat SET draft=?, revision=?, submitted=? WHERE id=? AND access=? AND submitted=0 AND revision<=?',JSON.stringify(order),b.revision,action==='submit'?1:0,p.id,key,b.revision).run();
      const saved=await sql('SELECT * FROM cafe_seat WHERE id=? AND access=?',p.id,key).first();
      guard(saved,403,'A hely másik eszközre került.');
      guard(action!=='submit'||saved.submitted,409,'Frissebb választás érkezett. Nyisd meg újra a rendelést.');
      return reply(participant(saved,true));
    }
    throw fail(404,'Ismeretlen művelet.');
  } catch(e){return reply({error:e.status?e.message:'A mentés nem sikerült. Próbáld újra.'},e.status||500)}
}
