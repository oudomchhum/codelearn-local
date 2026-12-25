const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const {spawn}=require('child_process');
const PORT=17322, TOKEN=crypto.randomBytes(24).toString('hex');
let busy=false;
function killTree(pid){ if(pid) spawn(path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe'),['/PID',String(pid),'/T','/F'],{shell:false,windowsHide:true,stdio:'ignore'}); }
function run(exe,args,cwd,input='',timeout=3000){
 return new Promise(resolve=>{
  const child=spawn(exe,args,{cwd,shell:false,windowsHide:true,env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:cwd,TMP:cwd,USERPROFILE:process.env.USERPROFILE,HOME:process.env.USERPROFILE,APPDATA:process.env.APPDATA,LOCALAPPDATA:process.env.LOCALAPPDATA,ProgramFiles:process.env.ProgramFiles,ProgramData:process.env.ProgramData,windir:process.env.windir,ComSpec:process.env.ComSpec,DOTNET_CLI_TELEMETRY_OPTOUT:'1',DOTNET_NOLOGO:'1'}});
  let out='',err='',timed=false;
  const timer=setTimeout(()=>{timed=true;killTree(child.pid)},timeout);
  child.stdout.on('data',d=>{if(out.length<65536)out+=d; if(out.length>65536)killTree(child.pid)});
  child.stderr.on('data',d=>{if(err.length<65536)err+=d; if(err.length>65536)killTree(child.pid)});
  child.on('error',e=>{clearTimeout(timer);resolve({ok:false,code:-1,stdout:out,stderr:err+e.message,timedOut:timed})});
  child.on('close',code=>{clearTimeout(timer);resolve({ok:code===0&&!timed,code,stdout:out.slice(0,65536),stderr:err.slice(0,65536),timedOut:timed})});
  child.stdin.on('error',()=>{}); child.stdin.end(input);
 });
}
async function execute(lang,code,input){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codelearn-'));
 try{
  if(lang==='c'||lang==='cpp'){
   const src=lang==='c'?'main.c':'main.cpp'; fs.writeFileSync(path.join(dir,src),code);
   const exe=lang==='c'?'C:\\msys64\\ucrt64\\bin\\gcc.exe':'C:\\msys64\\ucrt64\\bin\\g++.exe';
   const args=lang==='c'?['-std=c11','-O0','-Wall','-Wextra',src,'-o','program.exe']:['-std=c++17','-O0','-Wall','-Wextra',src,'-o','program.exe'];
   const comp=await run(exe,args,dir,'',10000);
   if(!comp.ok) return {status:'compile_error',stdout:'',stderr:comp.stderr||comp.stdout};
   const r=await run(path.join(dir,'program.exe'),[],dir,input,3000);
   return {status:r.timedOut?'timeout':(r.ok?'ok':'runtime_error'),stdout:r.stdout,stderr:r.stderr,compileStderr:comp.stderr};
  }
  if(lang==='csharp'){
   fs.writeFileSync(path.join(dir,'Program.cs'),code);
   fs.writeFileSync(path.join(dir,'app.csproj'),'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable></PropertyGroup></Project>');
   const comp=await run('C:\\Program Files\\dotnet\\dotnet.exe',['build','app.csproj','-c','Release','--nologo','--disable-build-servers'],dir,'',30000);
   if(!comp.ok) return {status:'compile_error',stdout:'',stderr:(comp.stdout+comp.stderr).slice(-6000)};
   const exe=path.join(dir,'bin','Release','net8.0','app.exe');
   const r=await run(exe,[],dir,input,3000);
   return {status:r.timedOut?'timeout':(r.ok?'ok':'runtime_error'),stdout:r.stdout,stderr:r.stderr};
  }
  return {status:'error',stderr:'Unknown language'};
 } finally { try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}catch{} }
}
const server=http.createServer(async(req,res)=>{
 const host=req.headers.host||'';
 if(!['127.0.0.1:'+PORT,'localhost:'+PORT].includes(host)){res.writeHead(403);return res.end('bad host')}
 if(req.url==='/'||req.url==='/index.html'){
   let html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('__TOKEN__',TOKEN);
   res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); return res.end(html);
 }
 if(req.headers['x-codelearn-token']!==TOKEN){res.writeHead(401);return res.end('unauthorized')}
 if(req.url==='/api/health'){let sdk=false;try{const {execFileSync}=require('child_process');sdk=execFileSync('C:\\Program Files\\dotnet\\dotnet.exe',['--list-sdks'],{timeout:5000,env:{...process.env,USERPROFILE:process.env.USERPROFILE||os.homedir(),HOME:process.env.USERPROFILE||os.homedir()}}).toString().trim().length>0}catch{} res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,gcc:fs.existsSync('C:\\msys64\\ucrt64\\bin\\gcc.exe'),gpp:fs.existsSync('C:\\msys64\\ucrt64\\bin\\g++.exe'),dotnet:fs.existsSync('C:\\Program Files\\dotnet\\dotnet.exe'),dotnetSdk:sdk}))}

 if(req.url==='/api/tts'&&req.method==='POST'){
   let body=''; req.setEncoding('utf8'); req.on('data',d=>{body+=d; if(body.length>10000)req.destroy()});
   req.on('end',async()=>{
     try{
       const j=JSON.parse(body);
       const text=String(j.text||'').slice(0,800);
       const voice=j.voice==='km-KH-PisethNeural'?'km-KH-PisethNeural':'km-KH-SreymomNeural';
       if(!text) throw new Error('empty text');
       const cacheDir=path.join(os.tmpdir(),'codelearn-tts'); fs.mkdirSync(cacheDir,{recursive:true});
       const hash=crypto.createHash('sha256').update(voice+'|'+text).digest('hex');
       const file=path.join(cacheDir,hash+'.mp3');
       if(!fs.existsSync(file)){
         const r=await run('python',['-m','edge_tts','--voice',voice,'--text',text,'--write-media',file],cacheDir,'',30000);
         if(!r.ok||!fs.existsSync(file)) throw new Error('edge-tts failed: '+(r.stderr||r.stdout));
       }
       const audio=fs.readFileSync(file);
       res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':audio.length}); res.end(audio);
     }catch(e){res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'error',stderr:e.message}))}
   }); return;
 }

 if(req.url==='/api/sql'&&req.method==='POST'){
   let body=''; req.setEncoding('utf8'); req.on('data',d=>{body+=d; if(body.length>20000)req.destroy()});
   req.on('end',()=>{
     try{
       const j=JSON.parse(body); const sql=String(j.sql||'').slice(0,8000);
       if(!sql.trim()) throw new Error('empty SQL');
       if(/\b(attach|detach|vacuum|pragma|load_extension)\b/i.test(sql)) throw new Error('Blocked SQL for safety');
       const {DatabaseSync}=require('node:sqlite');
       const db=new DatabaseSync(':memory:');
       db.exec(`CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT,city TEXT);
       CREATE TABLE products(id INTEGER PRIMARY KEY,name TEXT,category TEXT,price REAL,stock INTEGER);
       CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER,product_id INTEGER,quantity INTEGER);
       INSERT INTO customers VALUES(1,'Dara','Phnom Penh'),(2,'Sokha','Siem Reap'),(3,'Mina','Phnom Penh');
       INSERT INTO products VALUES(1,'Cap','Clothing',35,3),(2,'Shoes','Clothing',60,5),(3,'Headphones','Electronics',25,11),(4,'Tea Table','Furniture',180,7);
       INSERT INTO orders VALUES(1,1,1,2),(2,1,3,1),(3,2,2,1);`);
       let rows=[],columns=[],changes=0;
       const trimmed=sql.trim().replace(/;$/,'');
       if(/^(select|with)\b/i.test(trimmed)){
         const stmt=db.prepare(trimmed); rows=stmt.all().slice(0,200); columns=rows.length?Object.keys(rows[0]):[];
       }else{
         const info=db.exec(sql); changes=1;
         rows=db.prepare("SELECT 'OK' AS result").all(); columns=['result'];
       }
       db.close();
       const stdout=rows.map(r=>columns.map(c=>String(r[c])).join(' ')).join('\n');
       res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'ok',columns,rows,stdout,stderr:''}));
     }catch(e){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'compile_error',stdout:'',stderr:e.message}))}
   }); return;
 }
 if(req.url==='/api/run'&&req.method==='POST'){
   if(busy){res.writeHead(429,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'busy',stderr:'One run at a time'}))}
   let body=''; req.setEncoding('utf8'); req.on('data',d=>{body+=d; if(body.length>70000)req.destroy()});
   req.on('end',async()=>{
     try{
       const j=JSON.parse(body);
       if(!['c','cpp','csharp'].includes(j.language)||typeof j.code!=='string'||j.code.length>32768) throw new Error('bad request');
       busy=true; const r=await execute(j.language,j.code,String(j.stdin||'').slice(0,4096)); busy=false;
       res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(r));
     }catch(e){busy=false;res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'error',stderr:e.message}))}
   }); return;
 }
 res.writeHead(404);res.end('not found');
});
server.listen(PORT,'127.0.0.1',()=>console.log('CodeLearn Local http://127.0.0.1:'+PORT));
