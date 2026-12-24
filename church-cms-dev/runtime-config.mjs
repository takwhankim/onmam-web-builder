// Synthetic local CMS runtime options. Never bind a public interface in the review build.
export function runtimeConfig(env=process.env){
 const host=env.HOST||'127.0.0.1';
 if(!['127.0.0.1','::1'].includes(host))throw Error('HOST must be loopback for the local fixture');
 const raw=env.PORT??'0';if(!/^\d{1,5}$/.test(raw)||Number(raw)>65535)throw Error('PORT must be 0–65535');
 const port=Number(raw);
 let publicOrigin='';
 if(env.PUBLIC_ORIGIN){
  let u;try{u=new URL(env.PUBLIC_ORIGIN)}catch{throw Error('PUBLIC_ORIGIN must be an HTTP(S) origin')}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('PUBLIC_ORIGIN must be an HTTP(S) origin without path or credentials');
  publicOrigin=u.origin;
 }
 return Object.freeze({host,port,publicOrigin});
}
export const boundOrigin=(config,boundPort)=>'http://'+(config.host==='::1'?'[::1]':config.host)+':'+boundPort;
export const runtimePublicOrigin=(config,boundPort)=>config.publicOrigin||boundOrigin(config,boundPort);
