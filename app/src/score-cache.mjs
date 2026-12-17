// Exact, disk-backed score storage for native world Arena. No game state is modified.
// SQLite is loaded lazily so older packaged runtimes can retain the JSONL fallback.
export async function openScoreCache(file,{cacheKiB=8192,flushEvery=512}={}){
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(file);
 let pending=0,closed=false;
 try{
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA temp_store=FILE; PRAGMA busy_timeout=5000;');
  const kib=Math.max(1024,Math.min(32768,Math.floor(cacheKiB)||8192));
  db.exec('PRAGMA cache_size=-'+kib+'; CREATE TABLE IF NOT EXISTS scores (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;');
  const read=db.prepare('SELECT v FROM scores WHERE k=?'),write=db.prepare('INSERT OR REPLACE INTO scores(k,v) VALUES(?,?)'),size=db.prepare('SELECT COUNT(*) AS n FROM scores');
  const flush=()=>{if(pending){db.exec('COMMIT');pending=0;}};
  return {
   backend:'sqlite',cacheKiB:kib,
   get:k=>read.get(k)?.v,
   set:(k,v)=>{
    if(!pending)db.exec('BEGIN IMMEDIATE');
    try{write.run(k,v);pending++;if(pending>=flushEvery)flush();}
    catch(e){try{db.exec('ROLLBACK')}catch{}pending=0;throw e;}
   },
   taille:()=>Number(size.get().n),flush,
   close:()=>{if(closed)return;try{flush()}finally{closed=true;db.close()}}
  };
 }catch(e){db.close();throw e;}
}
