(() => {
 const canvas=document.getElementById("avatar3d"),fallback=document.querySelector(".holo-face");if(!canvas)return;canvas.hidden=true;if(fallback)fallback.style.opacity="1";return;
 const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});if(!gl){canvas.hidden=true;return}
 const vs=[
 'attribute vec3 aPosition; attribute vec3 aNormal; uniform float uYaw; uniform float uPitch; uniform float uAlpha; uniform float uLine; varying float vLight;',
 'void main(){float cy=cos(uYaw),sy=sin(uYaw);vec3 p=vec3(cy*aPosition.x+sy*aPosition.z,aPosition.y,-sy*aPosition.x+cy*aPosition.z);float cx=cos(uPitch),sx=sin(uPitch);p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);',
 'vec3 n=vec3(cy*aNormal.x+sy*aNormal.z,aNormal.y,-sy*aNormal.x+cy*aNormal.z);n=vec3(n.x,cx*n.y-sx*n.z,sx*n.y+cx*n.z);vLight=max(dot(normalize(n),normalize(vec3(-.45,.62,.8))),0.0);float k=2.7/(2.7-p.z);gl_Position=vec4(p.x*1.16*k,p.y*1.12*k,p.z*.24,1.0);gl_PointSize=2.0;}'
 ].join('\n');
 const fs=['precision mediump float;uniform float uAlpha;uniform float uLine;varying float vLight;','void main(){float rim=pow(1.0-clamp(vLight,0.0,1.0),2.0);vec3 c=mix(vec3(.035,.34,.53),vec3(.48,.91,1.0),.28+vLight*.62)+vec3(.12,.42,.55)*rim;gl_FragColor=vec4(c,uAlpha+rim*.12+uLine*.08);}'].join('\n');
 function compile(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const L={p:gl.getAttribLocation(program,'aPosition'),n:gl.getAttribLocation(program,'aNormal'),y:gl.getUniformLocation(program,'uYaw'),x:gl.getUniformLocation(program,'uPitch'),a:gl.getUniformLocation(program,'uAlpha'),l:gl.getUniformLocation(program,'uLine')};
 const rows=44,cols=64,pos=[],norm=[],tri=[],grid=[];
 for(let r=0;r<=rows;r++){const ph=.035+(Math.PI-.07)*r/rows,y=Math.cos(ph),ring=Math.sin(ph);for(let c=0;c<=cols;c++){const th=-Math.PI+2*Math.PI*c/cols,jaw=1-.15*Math.max(0,-y),x=.72*ring*Math.sin(th)*jaw,z=.57*ring*Math.cos(th)*(1-.05*Math.max(0,-y));pos.push(x,y*.98,z);let nx=x/(.72*.72),ny=y/(.98*.98),nz=z/(.57*.57),len=Math.hypot(nx,ny,nz)||1;norm.push(nx/len,ny/len,nz/len);if(r<rows&&c<cols){let a=r*(cols+1)+c,b=a+cols+1;tri.push(a,b,a+1,b,b+1,a+1);grid.push(a,a+1,a,b,b,a+1,b,b+1)}}}
 function buf(data,target){const b=gl.createBuffer();gl.bindBuffer(target,data&&target===gl.ELEMENT_ARRAY_BUFFER?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER);gl.bufferData(target,new(target===gl.ELEMENT_ARRAY_BUFFER?Uint16Array:Float32Array)(data),gl.STATIC_DRAW);return b}
 const pb=buf(pos,gl.ARRAY_BUFFER),nb=buf(norm,gl.ARRAY_BUFFER),tb=buf(tri,gl.ELEMENT_ARRAY_BUFFER),gb=buf(grid,gl.ELEMENT_ARRAY_BUFFER),lb=gl.createBuffer();
 function attrs(){gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.enableVertexAttribArray(L.p);gl.vertexAttribPointer(L.p,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.enableVertexAttribArray(L.n);gl.vertexAttribPointer(L.n,3,gl.FLOAT,false,0,0)}
 function zAt(x,y){return .57*Math.sqrt(Math.max(.035,1-x*x/(.72*.72)-y*y/(.98*.98)))+.012}
 function path(out,pts,steps=16){for(let i=0;i<pts.length-1;i++){let a=pts[i],b=pts[i+1];for(let j=0;j<steps;j++)for(let q of [j/steps,(j+1)/steps]){let x=a[0]+(b[0]-a[0])*q,y=a[1]+(b[1]-a[1])*q;out.push(x,y,zAt(x,y))}}}
 function arc(out,cx,cy,rx,ry,a0,a1,steps=24){for(let i=0;i<steps;i++)for(let t of [a0+(a1-a0)*i/steps,a0+(a1-a0)*(i+1)/steps]){let x=cx+Math.cos(t)*rx,y=cy+Math.sin(t)*ry;out.push(x,y,zAt(x,y)+.004)}}
 function features(time,state){const out=[];const listening=state==='listening',thinking=state==='thinking',speaking=state==='speaking';
 const pulse=.5+.5*Math.sin(time*(speaking?15:listening?5:2.2));
 const base=listening?.29+.035*pulse:thinking?.31+.018*Math.sin(time*2.4):.30;
 arc(out,0,0,base,base*.82,0,Math.PI*2,64);
 arc(out,0,0,base+.045,base*.82+.035,time*(thinking?.9:.18),time*(thinking?.9:.18)+Math.PI*1.52,42);
 arc(out,0,0,base-.055,base*.82-.045,-time*(thinking?1.1:.12),-time*(thinking?1.1:.12)+Math.PI*1.22,38);
 for(let i=0;i<12;i++){const a=i*Math.PI/6+time*(thinking?.18:.035),r1=.36,r2=.48+(listening?.035*pulse:0);const x1=Math.cos(a)*r1,y1=Math.sin(a)*r1*.82,x2=Math.cos(a)*r2,y2=Math.sin(a)*r2*.82;path(out,[[x1,y1],[x2,y2]],2)}
 for(let side of [-1,1]){arc(out,side*.49,0,.055,.13,time*.22,time*.22+Math.PI*2,24);path(out,[[side*.49,.14],[side*.49,.23],[side*.42,.29]],8)}
 if(speaking){for(let i=0;i<17;i++){const x=(i-8)*.027,h=.045+.13*(.5+.5*Math.sin(time*14+i*.82));path(out,[[x,-.02-h],[x,-.02+h]],2)}}
 else if(listening){for(let k=0;k<3;k++){const r=.16+k*.075+.018*pulse;arc(out,0,0,r,r*.82,time*-.35+k*.45,time*-.35+k*.45+Math.PI*2,48)}}
 else if(thinking){for(let k=0;k<4;k++){const a=time*(.8+k*.12)+k*Math.PI/2;const x=Math.cos(a)*.39,y=Math.sin(a)*.31;arc(out,x,y,.025,.025,0,Math.PI*2,12)}}
 else{for(let i=0;i<8;i++){const a=i*Math.PI/4+time*.08,x=Math.cos(a)*.4,y=Math.sin(a)*.33;arc(out,x,y,.012,.012,0,Math.PI*2,8)}}
 return out}

 let yaw=0,pitch=0,ty=0,tx=0,raf=0,start=performance.now();const resize=()=>{let d=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.floor(canvas.clientWidth*d)),h=Math.max(1,Math.floor(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}};new ResizeObserver(resize).observe(canvas);resize();
 const stage=canvas.parentElement;stage.addEventListener('pointermove',e=>{let r=stage.getBoundingClientRect();ty=((e.clientX-r.left)/r.width-.5)*.72;tx=-((e.clientY-r.top)/r.height-.5)*.28});stage.addEventListener('pointerleave',()=>{ty=0;tx=0});
 canvas.hidden=false;if(fallback)fallback.style.opacity='0';gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 function frame(now){resize();let t=(now-start)/1000;yaw+=(ty+Math.sin(t*.55)*.035-yaw)*.045;pitch+=(tx+Math.sin(t*.7)*.018-pitch)*.045;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);attrs();gl.uniform1f(L.y,yaw);gl.uniform1f(L.x,pitch);gl.uniform1f(L.a,.22);gl.uniform1f(L.l,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,tb);gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0);gl.uniform1f(L.a,.48);gl.uniform1f(L.l,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gb);gl.drawElements(gl.LINES,grid.length,gl.UNSIGNED_SHORT,0);const core=document.getElementById('core'),state=['speaking','thinking','listening'].find(s=>core?.classList.contains(s))||'standby',detail=features(t,state);gl.bindBuffer(gl.ARRAY_BUFFER,lb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(detail),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(L.p);gl.vertexAttribPointer(L.p,3,gl.FLOAT,false,0,0);gl.uniform1f(L.a,.9);gl.drawArrays(gl.LINES,0,detail.length/3);raf=requestAnimationFrame(frame)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else raf=requestAnimationFrame(frame)});raf=requestAnimationFrame(frame);window.addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});document.documentElement.classList.add('webgl-avatar-ready');
})();