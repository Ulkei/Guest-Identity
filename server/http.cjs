'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {dispatch}=require('./api.cjs');
const spec=JSON.parse(fs.readFileSync(path.join(__dirname,'openapi.json'),'utf8'));
const ORIGIN='https://alkei-guest-identity.onrender.com';
const MAX=16384;
const server=http.createServer(async(req,res)=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(req.headers.origin===ORIGIN)headers['Access-Control-Allow-Origin']=ORIGIN;
 const send=(status,data)=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status,headers);res.end(JSON.stringify(data));};
 try{
  if(req.method==='OPTIONS'){if(req.headers.origin!==ORIGIN)return send(403,{error:{code:'ORIGIN_DENIED'}});res.writeHead(204,{...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'});return res.end();}
  const url=new URL(req.url,'http://localhost');if(url.search)return send(400,{error:{code:'QUERY_NOT_SUPPORTED'}});
  if(req.method==='GET'&&url.pathname==='/openapi.json')return send(200,spec);
  if(req.method==='GET')return send(200,dispatch('GET',url.pathname));
  if(req.method!=='POST')return send(405,{error:{code:'METHOD_NOT_ALLOWED'}});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:{code:'JSON_REQUIRED'}});
  if(Number(req.headers['content-length'])>MAX){req.resume();return send(413,{error:{code:'BODY_TOO_LARGE'}});}
  let length=0,chunks=[];for await(const c of req){length+=c.length;if(length>MAX){send(413,{error:{code:'BODY_TOO_LARGE'}});return;}chunks.push(c);}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:{code:'INVALID_JSON'}});}
  return send(200,dispatch('POST',url.pathname,body));
 }catch(e){return send(e.status||500,{error:{code:e.code||'INTERNAL_ERROR',message:e.status?e.message:'Internal error'}});}
});
server.requestTimeout=10000;server.headersTimeout=10000;server.maxHeadersCount=40;
if(require.main===module)server.listen(Number(process.env.PORT||8080),'0.0.0.0');
module.exports=server;
