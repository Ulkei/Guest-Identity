/* Guest Identity / demonstration engine. Source records are immutable. */
const GI = (() => {
  const normalizePhone = v => { const s=String(v||'').replace(/\D/g,''); return s.length===11 && /^[78]/.test(s)?'+7'+s.slice(1):s.length===10?'+7'+s:null; };
  const normalizeName = v => String(v||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().split(/\s+/).sort().join(' ');
  const normalizeEmail = v => {const s=String(v||'').trim().toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;};
  function similarity(a,b){ a=normalizeName(a);b=normalizeName(b); if(!a||!b)return 0;const d=Array.from({length:a.length+1},(_,i)=>[i]); for(let j=0;j<=b.length;j++)d[0][j]=j; for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));return 1-d[a.length][b.length]/Math.max(a.length,b.length); }
  const key=(a,b)=>[a,b].sort().join('|');
  const eq=(a,b)=>a&&b&&a===b;
  function compare(a,b){
    if(a.tenant!==b.tenant)return {score:0,blocked:true,reasons:[],conflicts:['Разные рестораны']};
    let score=0,reasons=[],conflicts=[]; const phone=eq(normalizePhone(a.phone),normalizePhone(b.phone)), email=eq(normalizeEmail(a.email),normalizeEmail(b.email)), stable=eq(a.verifiedId,b.verifiedId), name=similarity(a.name,b.name);
    if(phone){score+=65;reasons.push('Телефоны совпадают после нормализации · +65');} else if(a.phone&&b.phone)reasons.push('Разные телефоны: возможна смена номера');
    if(email){score+=60;reasons.push('Совпадает разрешённый email · +60');}
    if(stable){score+=75;reasons.push('Совпадает проверенный ID лояльности · +75');}
    if(name>=.96){score+=25;reasons.push('Совпадает нормализованное имя · +25');}else if(name>=.78){score+=18;reasons.push('Имя похоже, возможна опечатка · +18');}else if(name>=.6){score+=8;reasons.push('Частичное сходство имени · +8');}
    if(a.verifiedId&&b.verifiedId&&a.verifiedId!==b.verifiedId)conflicts.push('Различаются проверенные уникальные ID лояльности');
    if(phone && name<.35 && a.name&&b.name && !stable && !email)conflicts.push('Общий телефон и существенно разные имена');
    return {score:Math.min(100,score),blocked:conflicts.length>0,reasons,conflicts,name,anchor:!!(phone||email||stable)};
  }
  const tenants=[{id:'R01',name:'Ресторан 01 · демо'},{id:'R02',name:'Ресторан 02 · демо'}];
  function generate(){const out=[];let n=0;const channels=['Бронирование','QR-меню','Лояльность','POS'];
    function add(tenant,truth,name,phone,email,verifiedId,channel,events){const id='G'+String(++n).padStart(4,'0');out.push({id,tenant,truth,name,phone,email,verifiedId,channel,events:events||[{id:'V-'+id,date:'2026-12-'+String(1+n%12).padStart(2,'0'),amount:3500+(n*1370)%18000}]});return out.at(-1);}
    const names=['Айжан Садыкова','Марат Омаров','Дана Алиева','Тимур Нуров','Алина Жукова','Сергей Ли','Асель Рахимова','Ильяс Каримов','Мира Ахметова','Арман Сеитов','Амина Ким','Никита Орлов','Жанна Исакова','Рустам Беков','Лаура Тен','Данияр Алиев'];
    for(const tenant of ['R01','R02']){const offset=tenant==='R01'?0:100;for(let i=0;i<12;i++){let k=offset+i+10;const num=String(k).padStart(7,'0'), phone='+7 (000) '+num, email='guest'+k+'@example.invalid', stable='L-'+tenant+'-'+k, name=names[i]; const first=add(tenant,'T'+tenant+i,name,phone,i%3===0?email:null,i%4===0?stable:null,channels[i%4]);
      if(i<8){const alt=i%4===0?'8 000 '+num:i%4===1?'+7 000 '+String(k+400).padStart(7,'0'):'8 000 '+num;add(tenant,first.truth,i%3===2?name.slice(0,-1):name,alt,i%3===0||i%4===1?email:null,i%4===0?stable:null,channels[(i+1)%4],i===0?[...first.events,{id:'V-extra-'+tenant,date:'2026-12-10',amount:8400}]:undefined);if(i===0)add(tenant,first.truth,'Садыкова Айжан','8 000 '+num,email,stable,'POS');}
    }
    // Deliberate shared-contact and name-only negatives, conflicting verified IDs and ambiguous same-name pairs.
    add(tenant,'X'+tenant+'1','Айжан Садыкова','8 000 '+String(offset+10).padStart(7,'0'),null,'OTHER-'+tenant,'POS');
    add(tenant,'X'+tenant+'2','Амина Ким','8 000 '+String(offset+20).padStart(7,'0'),null,null,'QR-меню');
    add(tenant,'X'+tenant+'3','Амина Ким',null,null,null,'Бронирование');
    add(tenant,'X'+tenant+'4','Арман Сеитов','8 000 '+String(offset+19).padStart(7,'0'),null,null,'POS');
    // Changed number with matching permitted identifier; missing corroboration case.
    add(tenant,'CH'+tenant,'Лаура Тен','8 000 '+String(offset+650).padStart(7,'0'),'change'+offset+'@example.invalid',null,'Бронирование');
    add(tenant,'CH'+tenant,'Лаура Тэн','8 000 '+String(offset+651).padStart(7,'0'),'change'+offset+'@example.invalid',null,'Лояльность');
    add(tenant,'MISS'+tenant,'Рустам Беков','8 000 '+String(offset+700).padStart(7,'0'),null,null,'POS');
    add(tenant,'MISS'+tenant,'Рустам Беков',null,null,null,'QR-меню');
    // Chain A-B-C: endpoints lack corroboration, must not auto-group.
    add(tenant,'CHAIN'+tenant,'Жанна Исакова','8 000 '+String(offset+800).padStart(7,'0'),null,null,'Бронирование');
    add(tenant,'CHAIN'+tenant,'Жанна Исакова','8 000 '+String(offset+800).padStart(7,'0'),'chain'+offset+'@example.invalid',null,'QR-меню');
    add(tenant,'CHAIN'+tenant,'Жанна Исакова',null,'chain'+offset+'@example.invalid',null,'POS');
    }return out;}
  function pairs(records, threshold=70){const result=[];for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++){const a=records[i],b=records[j];if(a.tenant!==b.tenant)continue;const c=compare(a,b);if(c.score>=threshold&&c.anchor || c.blocked&&c.anchor)result.push({ids:[a.id,b.id],key:key(a.id,b.id),...c});}return result.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));}
  function candidates(records,threshold=70,rejected=[]){const ps=pairs(records,threshold).filter(p=>!rejected.includes(p.key));const byKey=new Map(ps.map(p=>[p.key,p]));const valid=ps.filter(p=>!p.blocked);const groups=[];const seen=new Set(); // complete-link, no transitive-only merge
    for(const p of valid){const group=[...p.ids];for(const r of records){if(group.includes(r.id))continue;if(group.every(id=>{const q=byKey.get(key(id,r.id));return q&&!q.blocked;}))group.push(r.id);}
      if(group.length>2){const k=group.slice().sort().join('|');if(!seen.has(k)&&!rejected.includes(k)){seen.add(k);const links=[];for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)links.push(byKey.get(key(group[i],group[j])));groups.push({ids:group,key:k,score:Math.min(...links.map(x=>x.score)),blocked:false,reasons:['Все пары в группе независимо прошли порог сходства; конфликтов нет.'],conflicts:[],links});}}}
    return [...groups,...ps];}
  function evaluate(records,threshold){const ps=pairs(records,threshold), predicted=new Set(ps.filter(p=>!p.blocked).map(p=>p.key));let tp=0,fp=0,fn=0,tn=0;for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++){const a=records[i],b=records[j];if(a.tenant!==b.tenant)continue;const truth=a.truth===b.truth, positive=predicted.has(key(a.id,b.id));if(truth&&positive)tp++;else if(!truth&&positive)fp++;else if(truth)fn++;else tn++;}const suggested=ps.filter(p=>!p.blocked);const disputed=suggested.filter(p=>p.score<90).length;return {threshold,profiles:records.length,tp,fp,fn,tn,precision:tp/(tp+fp)||0,recall:tp/(tp+fn)||0,disputed,disputedShare:disputed/suggested.length||0,blocked:ps.filter(p=>p.blocked).length,suggested:suggested.length};}
  function aggregate(records){const map=new Map();let conflict=false;for(const r of records)for(const e of r.events){if(map.has(e.id)&& (map.get(e.id).amount!==e.amount||map.get(e.id).date!==e.date))conflict=true;else map.set(e.id,e);}const events=[...map.values()].sort((a,b)=>a.date.localeCompare(b.date));return {events,conflict,visits:events.length,amount:conflict?null:events.reduce((s,e)=>s+e.amount,0)};}
  function canMerge(records,ids,tenant,threshold,role,locked=[],rejected=[]){if(!['operator','admin'].includes(role))return 'Недостаточно прав';if(new Set(ids).size!==ids.length||ids.length<2)return 'Некорректный набор профилей';const rs=ids.map(id=>records.find(r=>r.id===id&&r.tenant===tenant));if(rs.some(r=>!r))return 'Профиль недоступен';if(ids.some(id=>locked.includes(id)))return 'Профиль уже объединён';for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){const c=compare(rs[i],rs[j]);if(c.blocked)return c.conflicts.join('; ');if(c.score<threshold||!c.anchor||rejected.includes(key(rs[i].id,rs[j].id)))return 'Не все пары прошли проверку';}if(aggregate(rs).conflict)return 'Противоречие в истории визитов';return null;}
  return {normalizePhone,normalizeName,similarity,compare,generate,pairs,candidates,evaluate,aggregate,canMerge,tenants,key};
})();
if(typeof module!=='undefined')module.exports=GI;
