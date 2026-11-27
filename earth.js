'use strict';
// 강의의 버퍼, MV.js 행렬, requestAnimationFrame 구조를 지구 메시로 확장.
var gl, program, mesh, buffers={}, locations={};
var state={height:35,speed:8,spin:true,lightMove:false,sun:35,power:1,palette:0,angle:0,yaw:-100,pitch:18,distance:3.35};
const LAT=180,LON=360,rad=Math.PI/180;
function elevation(lat,lon){
 const d=EARTH_DATA; const fy=Math.max(0,Math.min(d.rows-1,(lat-d.lat0)/d.step));
 const fx=(((lon-d.lon0)/d.step)%d.cols+d.cols)%d.cols;
 const y=Math.floor(fy),x=Math.floor(fx),yn=Math.min(y+1,d.rows-1),xn=(x+1)%d.cols,a=fx-x,b=fy-y;
 return (d.values[y*d.cols+x]*(1-a)+d.values[y*d.cols+xn]*a)*(1-b)+(d.values[yn*d.cols+x]*(1-a)+d.values[yn*d.cols+xn]*a)*b;
}
function createEarth(scale){
 const p=[],h=[],indices=[],n=new Float32Array((LAT+1)*(LON+1)*3);
 for(let i=0;i<=LAT;i++){const phi=(-90+i)*rad; for(let j=0;j<=LON;j++){
 const lon=-180+j,lambda=lon*rad;
 const height=elevation(-90+i,(i===0||i===LAT)?0:lon);const r=1+scale*Math.max(height,0)/6371000;
 p.push(r*Math.cos(phi)*Math.cos(lambda),r*Math.sin(phi),-r*Math.cos(phi)*Math.sin(lambda)); h.push(height);
 }}
 function triangle(a,b,c){let u=[0,1,2].map(k=>p[b*3+k]-p[a*3+k]),v=[0,1,2].map(k=>p[c*3+k]-p[a*3+k]);let q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(q[0]*p[a*3]+q[1]*p[a*3+1]+q[2]*p[a*3+2]<0){[b,c]=[c,b];q=q.map(x=>-x)}indices.push(a,b,c);for(const idx of [a,b,c])for(let k=0;k<3;k++)n[idx*3+k]+=q[k];}
 for(let i=0;i<LAT;i++)for(let j=0;j<LON;j++){let a=i*(LON+1)+j,b=a+LON+1;if(i>0)triangle(a,b,a+1);if(i<LAT-1)triangle(a+1,b,b+1);}
 // UV 이음선의 중복 정점은 동일 법선을 공유한다.
 for(let i=1;i<LAT;i++){let a=i*(LON+1)*3,b=(i*(LON+1)+LON)*3;for(let k=0;k<3;k++)n[a+k]=n[b+k]=n[a+k]+n[b+k];}
 for(let j=0;j<=LON;j++){n[j*3]=0;n[j*3+1]=-1;n[j*3+2]=0;let k=(LAT*(LON+1)+j)*3;n[k]=0;n[k+1]=1;n[k+2]=0;}
 for(let i=0;i<n.length;i+=3){let len=Math.hypot(n[i],n[i+1],n[i+2]);for(let k=0;k<3;k++)n[i+k]/=len||1;}
 return {positions:new Float32Array(p),normals:n,heights:new Float32Array(h),indices:new Uint16Array(indices)};
}
function updateGeometry(){mesh=createEarth(state.height);for(const [key,data] of Object.entries({vPosition:mesh.positions,vNormal:mesh.normals,vHeight:mesh.heights})){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[key]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);document.getElementById('stats').textContent=`정점 ${mesh.heights.length.toLocaleString()} · 삼각형 ${(mesh.indices.length/3).toLocaleString()}`;}
function draw(){
 const canvas=gl.canvas,dpr=Math.min(devicePixelRatio,2),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const model=mult(rotateX(state.pitch),rotateY(state.yaw+state.angle));const eye=vec3(0,0,state.distance),view=lookAt(eye,vec3(0,0,0),vec3(0,1,0)),proj=perspective(42,w/h,.1,20);
 for(const [key,value] of Object.entries({modelMatrix:model,viewMatrix:view,projectionMatrix:proj}))gl.uniformMatrix4fv(locations[key],false,flatten(value));
 gl.uniform3fv(locations.eye,eye);gl.uniform3fv(locations.lightDirection,[Math.sin(state.sun*rad),.35,Math.cos(state.sun*rad)]);gl.uniform1f(locations.lightPower,state.power);gl.uniform1i(locations.palette,state.palette);
 gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
}
let previous;
function render(now){const dt=previous===undefined?0:Math.min((now-previous)/1000,.1);previous=now;if(state.spin)state.angle=(state.angle+state.speed*dt)%360;if(state.lightMove){state.sun=(state.sun+12*dt+180)%360-180;document.getElementById('sun').value=state.sun;document.getElementById('sunValue').value=Math.round(state.sun)+'°';}draw();requestAnimationFrame(render);}
function init(){try{
 const canvas=document.getElementById('gl-canvas');gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL을 지원하는 브라우저에서 실행해주세요.');if(typeof EARTH_DATA==='undefined')throw Error('data/elevation.js가 없습니다. 폴더 전체를 압축 해제해주세요.');
 program=initShaders(gl,'vertex-shader','fragment-shader');if(program===-1)throw Error('셰이더 컴파일 실패');gl.useProgram(program);gl.clearColor(.035,.065,.10,1);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 for(const [key,size] of Object.entries({vPosition:3,vNormal:3,vHeight:1})){buffers[key]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffers[key]);const a=gl.getAttribLocation(program,key);gl.vertexAttribPointer(a,size,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a);}buffers.index=gl.createBuffer();
 for(const key of ['modelMatrix','viewMatrix','projectionMatrix','eye','lightDirection','lightPower','palette'])locations[key]=gl.getUniformLocation(program,key);
 updateGeometry();for(const key of ['height','speed','sun','power'])document.getElementById(key).oninput=e=>{state[key]=Number(e.target.value);document.getElementById(key+'Value').value=state[key]+({height:'배',speed:'°/s',sun:'°',power:''}[key]);if(key==='height')updateGeometry();};
 for(const key of ['spin','lightMove'])document.getElementById(key).onchange=e=>state[key]=e.target.checked;
 document.getElementById('palette').onchange=e=>state.palette=e.target.selectedIndex;
 document.getElementById('reset').onclick=()=>location.reload();let last=null;
 canvas.onpointerdown=e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(last){state.yaw+=(e.clientX-last[0])*.35;state.pitch=Math.max(-85,Math.min(85,state.pitch+(e.clientY-last[1])*.35));last=[e.clientX,e.clientY];}};canvas.onpointerup=canvas.onpointercancel=()=>last=null;
 canvas.addEventListener('wheel',e=>{e.preventDefault();state.distance=Math.max(2,Math.min(7,state.distance+e.deltaY*.002));},{passive:false});
 document.getElementById('controls').disabled=false;window.earthReady=true;requestAnimationFrame(render);
 }catch(e){document.getElementById('error').hidden=false;document.getElementById('error').textContent=e.message;console.error(e);}}
window.onload=init;
