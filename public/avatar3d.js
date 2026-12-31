(() => {
 const canvas=document.getElementById("avatar3d"),fallback=document.querySelector(".holo-face");if(!canvas)return;canvas.hidden=true;if(fallback)fallback.style.opacity="1";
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
 const gauss=(x,y,cx,cy,sx,sy)=>Math.exp(-((x-cx)*(x-cx))/(sx*sx)-((y-cy)*(y-cy))/(sy*sy));
 for(let r=0;r<=rows;r++){const ph=.035+(Math.PI-.07)*r/rows,y=Math.cos(ph),ring=Math.sin(ph);for(let c=0;c<=cols;c++){const th=-Math.PI+2*Math.PI*c/cols,jaw=1-.22*Math.max(0,-y)+.035*Math.max(0,y),x=.72*ring*Math.sin(th)*jaw,front=Math.pow(Math.max(0,Math.cos(th)),6);let z=.57*ring*Math.cos(th)*(1-.05*Math.max(0,-y));z+=front*(.105*gauss(x,y,0,.015,.075,.29)+.135*gauss(x,y,0,-.16,.105,.085)+.052*gauss(x,y,-.32,-.055,.16,.16)+.052*gauss(x,y,.32,-.055,.16,.16)+.035*gauss(x,y,-.245,.285,.17,.055)+.035*gauss(x,y,.245,.285,.17,.055)-.028*gauss(x,y,-.245,.185,.13,.065)-.028*gauss(x,y,.245,.185,.13,.065)+.018*gauss(x,y,0,-.305,.19,.07));pos.push(x,y*.98,z);let nx=x/(.72*.72),ny=y/(.98*.98),nz=z/(.57*.57),len=Math.hypot(nx,ny,nz)||1;norm.push(nx/len,ny/len,nz/len);if(r<rows&&c<cols){let a=r*(cols+1)+c,b=a+cols+1;tri.push(a,b,a+1,b,b+1,a+1);grid.push(a,a+1,a,b,b,a+1,b,b+1)}}}
 function buf(data,target){const b=gl.createBuffer();gl.bindBuffer(target,data&&target===gl.ELEMENT_ARRAY_BUFFER?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER);gl.bufferData(target,new(target===gl.ELEMENT_ARRAY_BUFFER?Uint16Array:Float32Array)(data),gl.STATIC_DRAW);return b}
 const pb=buf(pos,gl.ARRAY_BUFFER),nb=buf(norm,gl.ARRAY_BUFFER),tb=buf(tri,gl.ELEMENT_ARRAY_BUFFER),gb=buf(grid,gl.ELEMENT_ARRAY_BUFFER),lb=gl.createBuffer();
 function attrs(){gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.enableVertexAttribArray(L.p);gl.vertexAttribPointer(L.p,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.enableVertexAttribArray(L.n);gl.vertexAttribPointer(L.n,3,gl.FLOAT,false,0,0)}
 function zAt(x,y){const base=.57*Math.sqrt(Math.max(.035,1-x*x/(.72*.72)-y*y/(.98*.98)))+.012;return base+.105*gauss(x,y,0,.015,.075,.29)+.135*gauss(x,y,0,-.16,.105,.085)+.052*gauss(x,y,-.32,-.055,.16,.16)+.052*gauss(x,y,.32,-.055,.16,.16)+.035*gauss(x,y,-.245,.285,.17,.055)+.035*gauss(x,y,.245,.285,.17,.055)-.028*gauss(x,y,-.245,.185,.13,.065)-.028*gauss(x,y,.245,.185,.13,.065)+.018*gauss(x,y,0,-.305,.19,.07)}
 function path(out,pts,steps=16){for(let i=0;i<pts.length-1;i++){let a=pts[i],b=pts[i+1];for(let j=0;j<steps;j++)for(let q of [j/steps,(j+1)/steps]){let x=a[0]+(b[0]-a[0])*q,y=a[1]+(b[1]-a[1])*q;out.push(x,y,zAt(x,y))}}}
 function arc(out,cx,cy,rx,ry,a0,a1,steps=24){for(let i=0;i<steps;i++)for(let t of [a0+(a1-a0)*i/steps,a0+(a1-a0)*(i+1)/steps]){let x=cx+Math.cos(t)*rx,y=cy+Math.sin(t)*ry;out.push(x,y,zAt(x,y)+.004)}}
 function features(time,state){const out=[];const listening=state==='listening',thinking=state==='thinking',speaking=state==='speaking';
 const pulse=.5+.5*Math.sin(time*(speaking?15:listening?5:2.2));
 // Subtle perimeter HUD: the face remains the visual subject, not a central target.
 arc(out,0,0,.69,.88,time*.055,time*.055+Math.PI*2,88);
 arc(out,0,0,.73,.91,-time*.07,-time*.07+Math.PI*1.42,54);
 for(let side of [-1,1]){
  const cx=side*.245,ey=.19;
  // Brow, eyelid, iris and pupil geometry projected onto the holographic face.
  path(out,[[side*.105,.285],[side*.17,.315],[side*.245,.322],[side*.32,.305],[side*.385,.275]],10);
  arc(out,cx,ey,.125,.052,Math.PI*.04,Math.PI*.96,28);
  arc(out,cx,ey-.008,.105,.038,Math.PI*1.05,Math.PI*1.95,24);
  arc(out,cx,ey,.033,.033,0,Math.PI*2,24);
  arc(out,cx,ey,.012,.012,0,Math.PI*2,16);
  path(out,[[side*.39,.22],[side*.425,.16],[side*.43,.055],[side*.395,-.015]],9);
  // Cheek and temple contour accents.
  path(out,[[side*.43,.02],[side*.405,-.105],[side*.35,-.22],[side*.27,-.32]],12);
  path(out,[[side*.50,.31],[side*.53,.18],[side*.52,.02],[side*.48,-.12]],12);
 }
 // Hairline and forehead contour.
 arc(out,0,.47,.39,.20,Math.PI*.08,Math.PI*.92,42);
 path(out,[[-.40,.45],[-.34,.53],[-.22,.59],[0,.62],[.22,.59],[.34,.53],[.40,.45]],12);
 // Nose bridge, tip, nostrils and philtrum.
 path(out,[[0,.18],[0,.08],[0,-.015],[.025,-.105],[.055,-.17],[.04,-.205],[0,-.218],[-.04,-.205],[-.055,-.17]],8);
 path(out,[[-.10,-.18],[-.075,-.205],[-.045,-.215],[0,-.218],[.045,-.215],[.075,-.205],[.10,-.18]],10);
 path(out,[[0,-.225],[0,-.27]],5);
 // Mouth contour reacts to real speaking state.
 if(speaking){const open=.025+.075*pulse;path(out,[[-.16,-.31],[-.10,-.31-open],[0,-.315-open],[.10,-.31-open],[.16,-.31]],12);path(out,[[-.13,-.31],[0,-.30],[.13,-.31]],10)}
 else{path(out,[[-.17,-.31],[-.10,-.285],[0,-.28],[.10,-.285],[.17,-.31]],12);path(out,[[-.14,-.32],[0,-.34],[.14,-.32]],10)}
 // Chin, jawline and neck transition.
 path(out,[[-.31,-.34],[-.25,-.48],[-.15,-.59],[0,-.64],[.15,-.59],[.25,-.48],[.31,-.34]],12);
 path(out,[[-.19,-.64],[-.18,-.78],[0,-.84],[.18,-.78],[.19,-.64]],12);
 // Fine listening/thinking accents orbit the temples only.
 if(listening||thinking){for(let side of [-1,1])for(let k=0;k<3;k++){const y=.02+k*.105+(listening ? .012*pulse : 0);path(out,[[side*.54,y],[side*(.58+.018*k),y+.025]],4)}}
 else{for(let side of [-1,1])arc(out,side*.54,.04,.012,.012,0,Math.PI*2,10)}
 return out}

 let yaw=0,pitch=0,ty=0,tx=0,raf=0,start=performance.now();const resize=()=>{let d=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.floor(canvas.clientWidth*d)),h=Math.max(1,Math.floor(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}};new ResizeObserver(resize).observe(canvas);resize();
 const stage=canvas.parentElement;stage.addEventListener('pointermove',e=>{let r=stage.getBoundingClientRect();ty=((e.clientX-r.left)/r.width-.5)*.72;tx=-((e.clientY-r.top)/r.height-.5)*.28});stage.addEventListener('pointerleave',()=>{ty=0;tx=0});
 canvas.hidden=false;if(fallback)fallback.style.opacity='0';gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 function frame(now){resize();let t=(now-start)/1000;yaw+=(ty+Math.sin(t*.55)*.035-yaw)*.045;pitch+=(tx+Math.sin(t*.7)*.018-pitch)*.045;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);attrs();gl.uniform1f(L.y,yaw);gl.uniform1f(L.x,pitch);gl.uniform1f(L.a,.22);gl.uniform1f(L.l,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,tb);gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0);gl.uniform1f(L.a,.48);gl.uniform1f(L.l,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gb);gl.drawElements(gl.LINES,grid.length,gl.UNSIGNED_SHORT,0);const core=document.getElementById('core'),state=['speaking','thinking','listening'].find(s=>core?.classList.contains(s))||'standby',detail=features(t,state);gl.bindBuffer(gl.ARRAY_BUFFER,lb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(detail),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(L.p);gl.vertexAttribPointer(L.p,3,gl.FLOAT,false,0,0);gl.uniform1f(L.a,.9);gl.drawArrays(gl.LINES,0,detail.length/3);raf=requestAnimationFrame(frame)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else raf=requestAnimationFrame(frame)});raf=requestAnimationFrame(frame);window.addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});document.documentElement.classList.add('webgl-avatar-ready');
})();