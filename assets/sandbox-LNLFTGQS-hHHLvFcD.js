import{fileToolBindingOf as e,ht as t,isTextMime as n,markCodeExecution as r,normalizePath as i,pt as a,toolRunContextOf as o}from"./dist-BxHkfq_j.js";var s=`run_js`,c=`quickjs-emscripten`,l=1048576,u={timeoutMs:5e3,memoryLimitBytes:32*l,maxOutputChars:8e3,maxCodeChars:1e5},d={timeoutMs:6e4,memoryLimitBytes:256*l,maxOutputChars:1e5,maxCodeChars:1e6},f={timeoutMs:50,memoryLimitBytes:16*l,maxOutputChars:200,maxCodeChars:100},p=1e6,m=500,h=[`.js`,`.mjs`,`.json`],g=1e3,_=262144,v=200,y=4e3,b=(e,t)=>{let n=typeof e==`number`&&Number.isFinite(e)?Math.floor(e):NaN;return Number.isNaN(n)||n<=0?u[t]:Math.min(d[t],Math.max(f[t],n))},x=e=>({timeoutMs:b(e?.timeoutMs,`timeoutMs`),memoryLimitBytes:b(e?.memoryLimitBytes,`memoryLimitBytes`),maxOutputChars:b(e?.maxOutputChars,`maxOutputChars`),maxCodeChars:b(e?.maxCodeChars,`maxCodeChars`)}),S=class extends Error{constructor(e){super(e),this.name=`SandboxUnavailableError`}},C=e=>new S(`The sandbox (${s}) needs the optional package "${c}", which is not installed. Add it to your app: npm install ${c}${e?` (${e})`:``}`),w=e=>`${s} runs JavaScript you wrote in an isolated sandbox and returns what it printed (console.log) and the value of its last expression. It is plain JavaScript on QuickJS (ES2023, top-level await), not Node and not a browser: no network, no npm packages, no process${e?`; workspace files are reachable by relative path (import / require of .js, .mjs, .json) and through the async fs.readFile / fs.writeFile / fs.readdir`:`, no files`}. Never say that code was run, tested or printed something unless ${s} was called and returned it: quote its real output, and if it was not run, say so.`,T=`When the request needs code to be run, tested or checked on data, or a calculation that is easier to compute than to reason about, plan a step that calls ${s} for it.`,E=`Report the output of running code only when a ${s} call returned it; if the code was written but not run, say it was not run.`,D=(e,t)=>e.length>t?e.slice(0,t):e,ee=e=>e instanceof Error?`${e.name}: ${e.message}`:typeof e==`string`?e:`unknown error`,O=e=>{let t=e.lastIndexOf(`/`);return t<=0?`/`:e.slice(0,t)},k=(e,t)=>{let n=String(t);if(!/^(\.{1,2}\/|\/)/.test(n)||/[\\\0]/.test(n))throw Error(`Cannot load "${D(n,200)}": the sandbox has no packages and no Node or browser modules - only workspace files by path ("./lib.js")`);let r=n.startsWith(`/`)?[]:O(e).split(`/`).filter(Boolean);for(let e of n.split(`/`))if(e&&e!==`.`){if(e===`..`){if(r.length===0)throw Error(`Cannot load "${D(n,200)}": the path leaves the workspace`);r.pop()}else r.push(e)}let i=`/${r.join(`/`)}`;if(!h.some(e=>i.toLowerCase().endsWith(e)))throw Error(`Cannot load "${D(i,200)}": only ${h.join(`, `)} files can be imported`);return i},A=e=>{let t=new Set;for(let n of[/\bimport\s*(?:[\w$*{}\s,]*?\bfrom\s*)?(['"])([^'"\n]+)\1/g,/\bexport\s*[\w$*{}\s,]*?\bfrom\s*(['"])([^'"\n]+)\1/g,/\b(?:import|require)\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g])for(let r of e.matchAll(n))t.add(r[2]);return[...t]},j=e=>/(^|[\n;])\s*(import\s*[\w$*{'"]|export\s+[\w$*{])/.test(e),M=128,N=`(function (host, cfg) {
  'use strict';
  var g = globalThis, J = JSON, S = String, E = Error, P = Promise, M = Map, R = Reflect;
  var hostLog = host.log, hostTimer = host.timer, hostClear = host.clear;
  var hostCall = host.call, hostResolve = host.resolve, hostCompile = host.compile;
  function inspect(v, depth, seen) {
    var t = typeof v;
    if (t === 'string') return depth ? J.stringify(v) : v;
    if (t === 'bigint') return S(v) + 'n';
    if (t === 'function') return '[Function' + (v.name ? ': ' + v.name : '') + ']';
    if (t !== 'object' || v === null) return S(v);
    if (v instanceof E) return S(v.name) + ': ' + S(v.message) + (v.stack ? '\\n' + S(v.stack).replace(/\\n$/, '') : '');
    if (seen.indexOf(v) >= 0) return '[Circular]';
    if (depth > 4) return Array.isArray(v) ? '[Array]' : '[Object]';
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return S(v);
    seen.push(v);
    var parts = [], out, i, keys;
    if (Array.isArray(v)) {
      for (i = 0; i < v.length && i < 100; i++) parts.push(inspect(v[i], depth + 1, seen));
      if (v.length > 100) parts.push('... ' + (v.length - 100) + ' more');
      out = parts.length ? '[ ' + parts.join(', ') + ' ]' : '[]';
    } else if (v instanceof M) {
      v.forEach(function (val, key) { if (parts.length < 50) parts.push(inspect(key, depth + 1, seen) + ' => ' + inspect(val, depth + 1, seen)); });
      out = 'Map(' + v.size + ') {' + (parts.length ? ' ' + parts.join(', ') + ' ' : '') + '}';
    } else if (v instanceof Set) {
      v.forEach(function (val) { if (parts.length < 50) parts.push(inspect(val, depth + 1, seen)); });
      out = 'Set(' + v.size + ') {' + (parts.length ? ' ' + parts.join(', ') + ' ' : '') + '}';
    } else {
      keys = Object.keys(v);
      for (i = 0; i < keys.length && i < 50; i++) parts.push(keys[i] + ': ' + inspect(v[keys[i]], depth + 1, seen));
      if (keys.length > 50) parts.push('... ' + (keys.length - 50) + ' more');
      out = parts.length ? '{ ' + parts.join(', ') + ' }' : '{}';
    }
    seen.pop();
    return out;
  }
  function print(level) {
    return function () {
      var s = '', i;
      try {
        for (i = 0; i < arguments.length && s.length <= cfg.max; i++) s += (i ? ' ' : '') + inspect(arguments[i], 0, []);
      } catch (e) { s += '[unprintable]'; }
      hostLog(level, s.length > cfg.max ? s.slice(0, cfg.max + 1) : s);
    };
  }
  g.console = { log: print(''), info: print(''), debug: print(''), trace: print(''), warn: print('warn'), error: print('error') };
  function plain(v, depth, seen, budget) {
    var t = typeof v, out, i, keys;
    if ((budget.n -= 1) < 0) { budget.cut = true; return '[Truncated]'; }
    if (v === null || t === 'boolean' || t === 'undefined') return v;
    if (t === 'string') { if (v.length > cfg.max) { budget.cut = true; return v.slice(0, cfg.max); } return v; }
    if (t === 'number') return isFinite(v) ? v : S(v);
    if (t === 'bigint') return S(v) + 'n';
    if (t === 'symbol') return S(v);
    if (t === 'function') return '[Function' + (v.name ? ': ' + v.name : '') + ']';
    if (v instanceof E) return { name: S(v.name), message: S(v.message) };
    if (seen.indexOf(v) >= 0) return '[Circular]';
    if (depth >= 8) return Array.isArray(v) ? '[Array]' : '[Object]';
    if (v instanceof Date) return isNaN(v) ? null : v.toISOString();
    seen.push(v);
    if (v instanceof M) { out = []; v.forEach(function (val, key) { out.push([plain(key, depth + 1, seen, budget), plain(val, depth + 1, seen, budget)]); }); }
    else if (v instanceof Set) { out = []; v.forEach(function (val) { out.push(plain(val, depth + 1, seen, budget)); }); }
    else if (Array.isArray(v)) { out = []; for (i = 0; i < v.length && budget.n >= 0; i++) out.push(plain(v[i], depth + 1, seen, budget)); }
    else { out = {}; keys = Object.keys(v); for (i = 0; i < keys.length && budget.n >= 0; i++) out[keys[i]] = plain(v[keys[i]], depth + 1, seen, budget); }
    seen.pop();
    return out;
  }
  function serialize(v, max) {
    if (v === undefined) return '';
    var budget = { n: 20000, cut: false }, text;
    try { text = J.stringify(plain(v, 0, [], budget)); } catch (e) { text = J.stringify('[unserializable]'); }
    if (text === undefined) return '';
    if (text.length > max) return 'T' + text.slice(0, max);
    return (budget.cut ? 'C' : 'J') + text;
  }
  function describe(e) {
    var name = 'Error', message = '', stack = '';
    try {
      if (e instanceof E || (e && typeof e === 'object' && typeof e.message === 'string')) {
        name = S(e.name || 'Error'); message = S(e.message); stack = typeof e.stack === 'string' ? e.stack : '';
      } else { message = 'thrown: ' + inspect(e, 1, []); }
    } catch (x) { message = '[unprintable error]'; }
    return J.stringify([name.slice(0, cfg.nameMax), message.slice(0, cfg.textMax), stack.slice(0, cfg.textMax)]);
  }
  var timers = new M(), nextTimer = 1;
  function timer(repeat) {
    return function (fn, ms) {
      if (typeof fn !== 'function') throw new TypeError('the first argument must be a function');
      if (timers.size >= cfg.maxTimers) throw new RangeError('too many timers');
      var id = nextTimer++;
      ms = +ms; if (!(ms >= 0)) ms = 0; if (ms > 2147483647) ms = 2147483647;
      if (repeat && ms < 1) ms = 1;
      timers.set(id, { fn: fn, args: Array.prototype.slice.call(arguments, 2), ms: ms, repeat: repeat });
      hostTimer(id, ms);
      return id;
    };
  }
  function clear(id) { if (timers.delete(id)) hostClear(id); }
  function fire(id) {
    var t = timers.get(id);
    if (!t) return;
    if (t.repeat) hostTimer(id, t.ms); else timers.delete(id);
    R.apply(t.fn, undefined, t.args);
  }
  g.setTimeout = timer(false); g.setInterval = timer(true);
  g.clearTimeout = clear; g.clearInterval = clear;
  g.queueMicrotask = function (fn) { P.resolve().then(fn); };
  if (cfg.ops.length) {
    var fs = {};
    cfg.ops.forEach(function (op) {
      fs[op] = function () {
        var text;
        try { text = J.stringify(Array.prototype.slice.call(arguments)); } catch (e) { return P.reject(new TypeError('fs.' + op + ': the arguments must be plain data')); }
        if (text.length > cfg.maxCall) return P.reject(new RangeError('fs.' + op + ': the arguments are too large'));
        return hostCall(op, text).then(function (r) { return r === '' ? undefined : J.parse(r); });
      };
    });
    g.fs = fs;
  }
  var loaded = new M();
  function requireFrom(base) {
    return function require(spec) {
      var path = hostResolve(base, S(spec)), mod = loaded.get(path), made;
      if (mod) return mod.exports;
      mod = { exports: {} };
      loaded.set(path, mod);
      made = hostCompile(path);
      if (typeof made === 'string') mod.exports = J.parse(made);
      else made.call(mod.exports, mod, mod.exports, requireFrom(path), path, path.slice(0, Math.max(1, path.lastIndexOf('/'))));
      return mod.exports;
    };
  }
  g.require = requireFrom(cfg.filename);
  return { fire: fire, serialize: serialize, describe: describe };
})`,P=`<sandbox>`,F=`refused:`,I=65536,L=(e,t)=>{let n=new globalThis.WebAssembly.Memory({initial:f.memoryLimitBytes/I,maximum:Math.floor(t/I)});return e.newQuickJSWASMModuleFromVariant(e.newVariant(e.RELEASE_SYNC,{wasmMemory:n}))},R=async(e,t,n={})=>{let{limits:r}=t,i=t.filename??`/main.js`,a=t.modules,o=n.hostCall?t.hostOps??[]:[],s=(await L(e,r.memoryLimitBytes)).newRuntime();s.setMemoryLimit(r.memoryLimitBytes),s.setMaxStackSize(_);let c=s.newContext();return new Promise(e=>{let l=Date.now(),u=0,d=!1,f=!1,h=0,_=0,b=0,x=0,S=0,C=0,w,T=new Map,E=[],O=0,A=!1,I,L,R=`value`,z=()=>h+(_?Date.now()-_:0),B=()=>u===0?0:Date.now()-u-b-(x?Date.now()-x:0),V=()=>z()>r.timeoutMs||S===0&&B()>r.timeoutMs;s.setInterruptHandler(()=>d||V()?(f=!0,!0):!1);let H=(t,n)=>{if(!d){d=!0,w!==void 0&&clearTimeout(w);for(let e of T.values())clearTimeout(e);T.clear(),e({ok:!t,stdout:E.join(``),...n?{result:n.value}:{},...t?{error:t}:{},truncated:A,durationMs:Date.now()-l})}},U=()=>({name:`TimeoutError`,message:`the run was stopped after ${r.timeoutMs} ms (timeoutMs)`}),W=e=>{if(f)return U();try{let t;if(I){let n=c.callFunction(I.describe,c.undefined,e);t=n.error?void 0:JSON.parse(c.getString(n.value))}if(!Array.isArray(t)){let n=c.dump(e);t=[n?.name??`Error`,n?.message??String(n),n?.stack??``]}let[n,r,i]=t,a=String(i??``).split(`
`).filter(e=>e.trim()&&!e.includes(P)).join(`
`);return{name:D(String(n||`Error`),v),message:D(String(r??``),y),...a?{stack:D(a,y)}:{}}}catch{return f?U():{name:`Error`,message:`the program threw an error that could not be read`}}},G=e=>{f?H(U()):e instanceof RangeError?H({name:`RangeError`,message:`Maximum call stack size exceeded`}):H({name:`SandboxError`,message:D(ee(e),y)})},K=()=>{w!==void 0&&(clearTimeout(w),w=void 0),d||S>0||(w=setTimeout(()=>{w=void 0,V()?(f=!0,H(U())):K()},Math.max(1,r.timeoutMs-B()+1)))},q=()=>{for(;!d;){if(f){H(U());return}let e=c.getPromiseState(L);if(e.type===`rejected`){H(W(e.error));return}if(e.type===`pending`){T.size===0&&S===0&&H({name:`Error`,message:`the program awaits a promise that can never settle (nothing is left to run)`});return}if(R!==`value`){L=c.getProp(e.value,R===`script`?`value`:`default`),R=`value`;continue}if(!e.notAPromise){L=e.value;continue}if(T.size>0||S>0)return;let t=Math.max(200,r.maxOutputChars-O),n=c.callFunction(I.serialize,c.undefined,e.value,c.newNumber(t));if(n.error){H(W(n.error));return}let i=c.getString(n.value);i===``?H():i[0]===`T`?(A=!0,H(void 0,{value:D(i.slice(1),t)})):(A||=i[0]===`C`,H(void 0,{value:JSON.parse(i.slice(1))}));return}},J=e=>{if(!d){if(V())f=!0,H(U());else{_=Date.now();try{for(e();!d&&!f;){let e=s.executePendingJobs();if(e.error){let t=W(e.error);h+=Date.now()-_,_=0,H(t);return}if(!s.hasPendingJob())break}h+=Date.now()-_,_=0,q()}catch(e){h+=Date.now()-_,_=0,G(e)}}}},Y=(e,t)=>Object.assign(Error(t),{name:e}),X=c.newObject(),Z=(e,t)=>{c.setProp(X,e,c.newFunction(e,t))};Z(`log`,(e,t)=>{if(O>=r.maxOutputChars){A=!0;return}let n=c.getString(e),i=`${n?`[${n}] `:``}${c.getString(t)}
`;O+i.length>r.maxOutputChars&&(i=i.slice(0,r.maxOutputChars-O),A=!0),E.push(i),O+=i.length});let Q=(e,t)=>{T.set(e,setTimeout(()=>{Date.now()<t?V()?(f=!0,H(U())):Q(e,t):(T.delete(e),J(()=>{let t=c.callFunction(I.fire,c.undefined,c.newNumber(e));t.error&&H(W(t.error))}))},Math.max(0,Math.min(t-Date.now(),r.timeoutMs+1))))};Z(`timer`,(e,t)=>{let n=c.getNumber(e),r=c.getNumber(t),i=T.get(n);if(i!==void 0)clearTimeout(i);else if(T.size>=g)throw Y(`RangeError`,`too many timers`);Q(n,Date.now()+Math.max(0,r))}),Z(`clear`,e=>{let t=c.getNumber(e),n=T.get(t);n!==void 0&&(clearTimeout(n),T.delete(t))}),Z(`call`,(e,t)=>{let r=c.getString(e);if(!o.includes(r)||!n.hostCall)throw Y(`Error`,`fs.${D(r,40)} is not available in this sandbox`);if((C+=1)>m)throw Y(`RangeError`,`too many file operations in one run (limit ${m})`);let i=JSON.parse(c.getString(t)),a=c.newPromise();S===0&&(x=Date.now(),w!==void 0&&(clearTimeout(w),w=void 0)),S+=1;let s=e=>{--S,S===0&&(b+=Date.now()-x,x=0),d||(K(),J(e))};return n.hostCall(r,i).then(e=>s(()=>{let t=e===void 0?``:JSON.stringify(e);a.resolve(c.newString(t??``))}),e=>s(()=>{a.reject(c.newError({name:`Error`,message:D(e instanceof Error?e.message:String(e),y)}))})),a.handle});let $=e=>{if(!a)throw Y(`Error`,`Cannot load "${D(e,200)}": this sandbox has no files`);if(!Object.hasOwn(a,e))throw Y(`Error`,`Cannot load "${D(e,200)}": no such file in the workspace (a module must exist before the run and be named by a literal path)`);return a[e]},te=(e,t)=>{try{return k(e,t)}catch(e){throw Y(`Error`,e instanceof Error?e.message:String(e))}};Z(`resolve`,(e,t)=>c.newString(te(c.getString(e),c.getString(t)))),Z(`compile`,e=>{let t=c.getString(e),n=$(t);if(t.toLowerCase().endsWith(`.json`))return c.newString(n);let r=c.evalCode(`(function (module, exports, require, __filename, __dirname) {${n}
})`,t);return r.error?{error:r.error}:r.value}),s.setModuleLoader(e=>{try{if(e.startsWith(F))throw Error(e.slice(F.length));let t=$(e);return e.toLowerCase().endsWith(`.json`)?`export default JSON.parse(${JSON.stringify(t)})`:t}catch(e){return{error:e}}},(e,t)=>{try{return k(e,t)}catch(e){return`${F}${e instanceof Error?e.message:String(e)}`}});try{let e=c.evalCode(N,P);if(e.error){H({name:`SandboxError`,message:`the sandbox runtime failed to start`});return}let t=c.callFunction(e.value,c.undefined,X,c.evalCode(`(${JSON.stringify({max:r.maxOutputChars,nameMax:v,textMax:y,maxTimers:g,maxCall:p+2e3,ops:o,filename:i})})`,P).unwrap());if(t.error){H({name:`SandboxError`,message:`the sandbox runtime failed to start`});return}I={fire:c.getProp(t.value,`fire`),serialize:c.getProp(t.value,`serialize`),describe:c.getProp(t.value,`describe`)}}catch(e){G(e);return}u=Date.now(),n.onStart?.(),K(),J(()=>{let e=c.evalCode(t.code,i,M);R=`script`,e.error&&!f&&j(t.code)&&(e=c.evalCode(t.code,i,{type:`module`}),R=`module`),e.error?H(W(e.error)):L=e.value})})},z=(e,t)=>{let n;try{n=JSON.stringify(e)}catch{return{value:`[unserializable]`,cut:!0}}return n===void 0?{value:void 0,cut:!1}:n.length>t?{value:n.slice(0,t),cut:!0}:{value:JSON.parse(n),cut:!1}},B=(e,t)=>{let n=e&&typeof e==`object`?e:{},r=n.truncated===!0,i=typeof n.stdout==`string`?n.stdout:``;i.length>t.maxOutputChars&&(i=i.slice(0,t.maxOutputChars),r=!0);let a={ok:n.ok===!0,stdout:i,truncated:r,durationMs:0};if(Object.hasOwn(n,`result`)&&n.result!==void 0){let e=z(n.result,Math.max(200,t.maxOutputChars-i.length));e.value!==void 0&&(a.result=e.value),r||=e.cut}if(n.error&&typeof n.error==`object`){let e=n.error;a.error={name:D(typeof e.name==`string`?e.name:`Error`,v),message:D(typeof e.message==`string`?e.message:``,y),...typeof e.stack==`string`&&e.stack?{stack:D(e.stack,y)}:{}},a.ok=!1}else a.ok||(a.error={name:`Error`,message:`the run failed`});return a.truncated=r,a.durationMs=typeof n.durationMs==`number`&&Number.isFinite(n.durationMs)&&n.durationMs>=0?Math.round(n.durationMs):0,a},V=(e,t,n={})=>new Promise((r,i)=>{let{limits:a}=t,o=Date.now(),s=n.graceMs??1e3,c=!1,l=0,u,d=()=>{c=!0,u!==void 0&&clearTimeout(u),n.signal?.removeEventListener(`abort`,h);try{e.terminate?.()}catch{}},f=e=>{c||(d(),r({...e,durationMs:Date.now()-o}))},p=e=>{c||(d(),i(e))},m=(e,t)=>({ok:!1,stdout:``,error:{name:e,message:t},truncated:!1,durationMs:0});function h(){p(Object.assign(Error(`The run was aborted`),{name:`AbortError`}))}let g=(e,t)=>{u!==void 0&&clearTimeout(u),u=setTimeout(t,e)},_=()=>g(a.timeoutMs+s,()=>f(m(`TimeoutError`,`the run was killed after ${a.timeoutMs} ms (timeoutMs): it did not stop by itself`)));n.signal?.aborted?h():(n.signal?.addEventListener(`abort`,h,{once:!0}),g(n.startupMs??2e4,()=>p(new S(`the sandbox worker did not start in time`))),e.listen(t=>{if(c)return;let r=t;switch(r?.type){case`started`:_();break;case`host-call`:{let t=r.id;l+=1,u!==void 0&&(clearTimeout(u),u=void 0);let i=t=>{--l,c||(l===0&&_(),e.post(t))};(n.hostCall?n.hostCall(String(r.op),Array.isArray(r.args)?r.args:[]):Promise.reject(Error(`this sandbox has no files`))).then(e=>i({type:`host-result`,id:t,ok:!0,value:e}),e=>i({type:`host-result`,id:t,ok:!1,error:D(e instanceof Error?e.message:String(e),y)}));break}case`done`:f(B(r.result,a));break;case`failed`:p(r.code===`peer-missing`?C(D(String(r.message),300)):new S(`the sandbox engine failed: ${D(String(r.message),300)}`))}},e=>f(m(`SandboxError`,`the sandbox stopped unexpectedly: ${D(e,300)}`))),e.post({type:`run`,request:t}))}),H=e=>{let t=0,n=[];return async r=>{t>=e&&await new Promise(e=>n.push(e)),t+=1;try{return await r()}finally{--t,n.shift()?.()}}},U=t=>{let n;for(let[r,i]of Object.entries(t)){let t=e(i);t&&t.op!==`delete`&&(n||={vfs:t.vfs},n.vfs===t.vfs&&(n[t.op]??=r))}return n&&(n.read||n.write||n.list)?n:void 0},W=e=>[...e.read?[`readFile`]:[],...e.write?[`writeFile`]:[],...e.list?[`readdir`]:[]],G=(e,t)=>{if(typeof e!=`string`||!e)throw Error(`${t}: a path (string) is required`);return i(e)},K=async(e,t,r,i)=>{if(!e.read)throw Error(`reading files is not available in this sandbox`);await r?.(e.read,{path:t},!0);let a=await e.vfs.read(t);if(!a)throw Error(`no file "${t}"`);if(a.encoding===`base64`&&!n(a.mimeType))throw Error(`"${t}" is a binary file (${a.mimeType}) and cannot be read as text`);let o=a.encoding===`base64`?atob(a.content):a.content;if(o.length>i)throw Error(`"${t}" is ${o.length} characters; the sandbox reads at most ${i}`);return o},q=(e,t,n)=>async(r,i)=>{switch(r){case`readFile`:return K(e,G(i[0],`fs.readFile`),t,p);case`writeFile`:{if(!e.write)throw Error(`writing files is not available in this sandbox`);let r=G(i[0],`fs.writeFile`),a=i[1];if(typeof a!=`string`)throw Error(`fs.writeFile: the content must be a string`);if(a.length>1e6)throw Error(`fs.writeFile: ${a.length} characters; the sandbox writes at most ${p}`);await t?.(e.write,{path:r,content:a},!1);let o=await e.vfs.write(r,a);n?.(o);return}case`readdir`:{if(!e.list)throw Error(`listing files is not available in this sandbox`);let n=i[0]===void 0||i[0]===`/`?`/`:G(i[0],`fs.readdir`);return await t?.(e.list,{prefix:n},!0),(await e.vfs.list(n)).map(e=>e.path)}default:throw Error(`fs.${String(r).slice(0,40)} is not available in this sandbox`)}},J=async(e,t,n,r,a)=>{let o={};if(!e.read)return o;let s=new Set,c=[{source:t,base:n}],l=0;for(;c.length>0;){let{source:t,base:n}=c.shift();for(let u of A(t)){let t;try{t=i(k(n,u))}catch{continue}if(s.has(t)||(s.add(t),!h.some(e=>t.toLowerCase().endsWith(e))))continue;if(s.size>64)return o;let d;try{d=await K(e,t,r,a)}catch{continue}l+d.length>2e6||(l+=d.length,o[t]=d,t.toLowerCase().endsWith(`.json`)||c.push({source:d,base:t}))}}return o},Y=4,X=e=>({post:t=>e.postMessage(t),listen:(t,n)=>{e.addEventListener(`message`,e=>t(e.data)),e.addEventListener(`error`,e=>n?.(e?.message||`the worker failed`)),e.start?.()},terminate:()=>e.terminate?.()}),Z=async e=>{let t;try{t=e?await e():await import(c)}catch(t){throw C(e?t?.message:`in a bundled app pass sandbox.worker, or sandbox.engine: () => import('quickjs-emscripten')`)}let n=t;if(typeof n?.newQuickJSWASMModuleFromVariant!=`function`||typeof n.newVariant!=`function`)throw C(`what sandbox.engine returned is not the quickjs-emscripten module`);return n},Q=(e,t)=>`Run JavaScript in an isolated sandbox and get back what it printed (console.log) and the value of its last expression. Use it to actually execute code you wrote - a function on test data, a calculation, a parser on a sample - instead of predicting its output. Plain JavaScript on QuickJS (ES2023, top-level await, setTimeout): no Node or browser APIs, no network, no packages${t?``:`, no files`}. `+(t?`Workspace files: import or require them by relative path (.js, .mjs, .json), or use the async fs.readFile(path), fs.writeFile(path, text), fs.readdir(path). `:``)+`Limits: ${e.timeoutMs} ms, ${Math.round(e.memoryLimitBytes/1048576)} MiB. A failing program returns { ok: false, error } with its stack: read it and fix the code.`,$=(e,n={},c=()=>{})=>{let l=x(e),u=e.files===!1?void 0:U(n),d=H(Y);e.worker||c(`[sandbox] no sandbox.worker: run_js runs on the page thread (isolated, but a long native call in the guest blocks the page). Pass a worker factory.`);let f=async(t,n)=>{let r=o(n),a=r?.approve,f=n?.abortSignal,p=typeof t?.code==`string`&&t.code.trim()!==``,m=typeof t?.entry==`string`&&t.entry.trim()!==``;if(m&&!u?.read)throw Error(`${s}: "entry" needs workspace files; pass the program as "code"`);if(p===m)throw Error(`${s}: pass ${u?.read?`either "code" or "entry" (a workspace file)`:`"code"`}`);let h=t.code,g=`/main.js`;if(m&&u){if(g=i(t.entry),!/\.(js|mjs)$/i.test(g))throw Error(`${s}: "entry" must be a .js or .mjs file, got "${g}"`);h=await K(u,g,a,l.maxCodeChars)}if(h.length>l.maxCodeChars)throw Error(`${s}: the code is ${h.length} characters; the limit is ${l.maxCodeChars}`);let _={code:h,filename:g,limits:l};u&&(_.modules=await J(u,h,g,a,l.maxCodeChars),_.hostOps=W(u));let v=u?q(u,a,e=>r?.emit({type:`file.written`,path:e.path,mediaType:e.mimeType,bytes:e.size,...r.step?{step:r.step}:{}})):void 0;return d(async()=>{let t;if(e.worker)try{t=e.worker()}catch(e){c(`[sandbox] sandbox.worker failed (${e?.message??e}); running on the page thread`)}if(t)return V(X(t),_,{hostCall:v,signal:f});let n=Date.now();return{...B(await R(await Z(e.engine),_,{hostCall:v}),l),durationMs:Date.now()-n}})},p=!!u?.read,m=t({description:Q(l,!!u),inputSchema:a({type:`object`,properties:{code:{type:`string`,description:`The program. Print with console.log; the value of the last expression is returned as "result".`},...p?{entry:{type:`string`,description:`Instead of "code": the path of a workspace .js / .mjs file to run, e.g. "/main.js".`}}:{}},...p?{}:{required:[`code`]},additionalProperties:!1}),execute:f});return{tools:{[s]:r(m)},notes:{planner:T,executor:w(!!u),synthesizer:E},files:!!u,thread:e.worker?`worker`:`page`}};export{$ as createSandbox};