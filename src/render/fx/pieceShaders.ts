// HZ-PUL-FX: sombreadores de las piezas de los hechizos. Todo el dibujo (llamas, hielo, grecas de
// mola, glifos…) es matemático: no hay texturas ni assets. Dos programas: suelo y aire.
// Salida con alfa premultiplicada: `solid` = 0 suma luz (brillos), 1 tapa como materia.
import { Effect } from '@babylonjs/core';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*0.55+vn(p*2.03+7.1)*0.3+vn(p*4.1+3.7)*0.15; }
// x = distancia a la celda, y = distancia al borde entre celdas (grietas, cristales).
vec2 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=8.,b=8.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 q=i+g;
    vec2 o=vec2(h21(q),h21(q+17.3)); float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; }
  return vec2(a,b-a); }
`;

Effect.ShadersStore['fxGroundVertexShader'] = `
precision highp float;
attribute vec3 position;
attribute vec4 look;   // x, y locales (m), dibujo, semilla
attribute vec4 timing; // nacimiento, vida, movimiento, forma
attribute vec4 dims;   // medida A, medida B, fracción en que el frente llega al borde, propio (1) o ajeno (0)
attribute vec4 tint;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float now;
varying vec4 vLook; varying vec4 vDims; varying vec4 vColor; varying vec3 vK;
void main(){
  float age=now-timing.x; float k=age/timing.y;
  vLook=look; vDims=dims; vColor=tint; vK=vec3(k,age,timing.z*10.0+timing.w);
  vec4 c=viewProjection*vec4(position,1.0);
  // Un poco más cerca de la cámara sólo en profundidad: no se hunde en el relieve ni en el adoquinado.
  vec4 q=viewProjection*vec4(position+normalize(eye-position)*0.3,1.0);
  c.z=q.z/q.w*c.w;
  gl_Position=(k<0.0||k>=1.0)?vec4(2.0,2.0,2.0,1.0):c;
}`;

Effect.ShadersStore['fxGroundFragmentShader'] = `
precision highp float;
uniform float now;
varying vec4 vLook; varying vec4 vDims; varying vec4 vColor; varying vec3 vK;
${NOISE}
float bar(vec2 p,float a,float w){ return max(abs(p.x)-a,abs(p.y)-w*0.5); }
void main(){
  vec2 p=vLook.xy; int pat=int(vLook.z+0.5); float sd=vLook.w; float k=vK.x; float age=vK.y;
  int motion=int(vK.z/10.0+0.01); int shape=int(vK.z-float(motion)*10.0+0.5);
  float A=vDims.x,B=vDims.y; float r=length(p); float d; float reach=A; float u;
  // d < 0 dentro de la forma real; u = 0..1 a lo largo del recorrido.
  if(shape==0){ d=r-A; u=r/A; }
  else if(shape==1){ float an=abs(atan(p.y,p.x)); d=max(r-A,(an-B*0.5)*max(r,0.05)); u=r/A; }
  else if(shape==2){ d=max(max(-p.x,p.x-A),abs(p.y)-B*0.5); u=p.x/A; }
  else if(shape==3){ d=min(bar(p,A,B),bar(p.yx,A,B)); u=r/A; }
  else if(shape==4){ d=max(abs(p.x),abs(p.y))-A*0.5; u=r/(A*0.7); }
  else { vec2 q=vec2(p.x+p.y,p.y-p.x)*0.70711; d=min(min(bar(p,A,B),bar(p.yx,A,B)),min(bar(q,A,B),bar(q.yx,A,B))); u=r/A; }
  if(d>0.0) discard;
  float an=atan(p.y,p.x);
  float front=clamp(k/max(vDims.z,0.02),0.0,1.0); front=1.0-(1.0-front)*(1.0-front);
  float reveal=1.0,hot=0.0;
  if(motion==1||motion==4){ reveal=smoothstep(0.0,0.06,front*1.06-u); hot=smoothstep(0.24,0.0,abs(front*1.02-u))*(1.0-smoothstep(0.75,1.0,front)*0.7); }
  else if(motion==2){ float g=1.0-front; reveal=smoothstep(-0.03,0.03,u-g); hot=smoothstep(0.22,0.0,abs(u-g)); }
  else if(motion==3){ float w=shape==1?(an/B+0.5):fract(an/6.28318+0.5); reveal=smoothstep(0.0,0.05,front*1.05-w); hot=smoothstep(0.3,0.0,front*1.02-w)*step(w,front*1.02); }
  float t=now+sd*17.0; vec2 q=p; if(motion==5){ float s=sin(age*2.2+r*0.4),c=cos(age*2.2+r*0.4); q=mat2(c,-s,s,c)*p; }
  float a=0.3,h=0.0,solid=0.55; vec2 flow=p-(r>0.01?p/r:vec2(0.0))*age*0.9;
  if(pat==0){ float n=fbm(flow*1.9+sd*9.0+vec2(0.0,-t*0.5)); float m=smoothstep(0.36,0.72,n); a=0.22+0.7*m; h=smoothstep(0.55,0.85,n); solid=0.45; }
  else if(pat==1){ vec2 c=cell(q*1.7+sd*9.0); float e=smoothstep(0.07,0.0,c.y); a=0.42+0.25*c.x+0.45*e; h=-0.45+0.35*c.x+1.1*e; solid=0.75; }
  else if(pat==2){ float w=sin((r*5.5-age*7.0)+fbm(p*1.3+sd)*4.0); float f=smoothstep(0.72,0.98,w); a=0.38+0.2*w*w+0.4*f; h=f*0.75-0.2*(1.0-w)*0.5; solid=0.75; }
  else if(pat==3){ vec2 c=cell(q*1.25+sd*9.0); float e=smoothstep(0.13,0.02,c.y); float n=fbm(p*3.0+sd); a=0.38+0.25*n+0.4*e; h=n*0.45-e*1.1; solid=0.95; }
  else if(pat==4){ float s=sin(an*3.0+r*3.4-age*9.0+fbm(p+sd)*2.0); if(shape==2) s=sin(p.y*7.0+fbm(vec2(p.x*0.8-age*5.0,p.y*2.0)+sd)*5.0); float f=smoothstep(0.62,0.98,s); a=0.1+0.6*f; h=f*0.55; solid=0.35; }
  else if(pat==5){ float fl=floor(t*14.0); vec2 w=p*1.35+vec2(fbm(p*2.2+fl),fbm(p*2.2-fl))*1.1; float e=smoothstep(0.09,0.0,cell(w+sd*9.0).y); a=0.16+0.95*e*(0.6+0.4*h21(vec2(fl,sd))); h=e*0.55; solid=0.25; }
  else if(pat==6){ // Greca de mola: franjas concéntricas escalonadas, como tela recortada.
    float g=floor(an*2.5465+0.5)/2.5465; float off=step(0.5,fract(an*1.2732+age*0.15))*0.12; float b=fract((u+off)*3.0+0.1); float f=step(0.62,b); float f2=step(0.3,b)*step(b,0.42); a=0.2+0.6*f+0.4*f2; h=f2; solid=0.6; }
  else if(pat==7){ float w=abs(sin(an*4.0+fbm(p*1.6+sd*5.0)*5.0+r*1.2)); float e=smoothstep(0.3,0.05,w)*step(0.08,u); a=0.25+0.7*e; h=fbm(p*4.0)*0.3*e-0.7*(1.0-e); solid=1.0; }
  else if(pat==8){ vec2 g=p*1.5+sd; vec2 i=floor(g); vec2 f=fract(g)-0.5; float o=h21(i); float w=fract(t*1.4+o); float rr=length(f+vec2(o-0.5,h21(i+3.1)-0.5)*0.5); float e=smoothstep(0.05,0.0,abs(rr-w*0.42))*(1.0-w); a=0.24+0.9*e; h=e; solid=0.55; }
  else if(pat==9){ float n=fbm(p*1.1+vec2(t*0.25,-t*0.12)+sd); a=0.25+0.6*smoothstep(0.3,0.7,n); h=n*0.4; solid=0.9; }
  else { float w=0.5+0.5*sin(an*8.0+age*1.5); float f=smoothstep(0.55,1.0,w)*(1.0-u); a=0.2+0.45*f+0.25*(1.0-u); h=0.5+0.5*f; solid=0.3; }
  // Disolución por ruido al final, y entrada corta.
  float n2=fbm(p*2.3+sd*3.0); float out1=1.0-smoothstep(0.0,0.25,(k-0.55)*2.4-n2*0.9);
  float body=a*reveal*out1;
  // Línea del borde real: visible toda la vida, más viva la propia.
  float bw=mix(0.035,0.055,max(vDims.w,0.0)); float edge=smoothstep(bw+0.03,bw,-d)*(1.0-smoothstep(0.7,1.0,k))*min(1.0,age*14.0);
  edge*=step(-0.5,vDims.w); if(vDims.w<-0.5) body*=smoothstep(0.0,A*0.45,-d);
  float dash=pat==6?1.0:0.75+0.25*step(0.35,fract((shape==2?p.x*1.4:an*max(A,0.6)*1.2)+sd));
  h=clamp(h+hot*0.9,-1.0,1.0);
  vec3 core=mix(vColor.rgb,vec3(1.0),0.5); vec3 dark=vColor.rgb*0.28;
  vec3 col=h>0.0?mix(vColor.rgb,core,h):mix(vColor.rgb,dark,-h);
  body=clamp(body*(1.0+hot*0.7),0.0,1.0); float al=max(body*0.8,edge*dash*mix(0.6,0.95,max(vDims.w,0.0)))*vColor.a;
  col=mix(col,core,edge*0.45);
  gl_FragColor=vec4(col*al,al*mix(solid,0.8,edge));
}`;

Effect.ShadersStore['fxAirVertexShader'] = `
precision highp float;
attribute vec3 position; // ancla en el mundo
attribute vec3 off;      // desplazamiento de la esquina
attribute vec4 look;     // u, v, dibujo, semilla
attribute vec4 timing;   // nacimiento, vida, modo, curva de tamaño
attribute vec3 vel;
attribute vec4 tint;
uniform mat4 viewProjection;
uniform vec3 eye; uniform vec3 camRight; uniform vec3 camUp;
uniform float now;
varying vec4 vLook; varying vec4 vColor; varying vec2 vK;
void main(){
  float age=now-timing.x; float k=age/timing.y; int mode=int(timing.z+0.5); int cur=int(timing.w+0.5);
  float e=1.0-(1.0-clamp(k,0.0,1.0))*(1.0-clamp(k,0.0,1.0)); float s=1.0;
  if(cur==1) s=0.12+0.88*e; else if(cur==2) s=1.0-0.92*e;
  else if(cur==3) s=smoothstep(0.0,0.14,k)*(1.0+0.12*smoothstep(0.2,0.1,k))*(1.0-smoothstep(0.78,1.0,k));
  else if(cur==4) s=0.55+0.6*e;
  vec3 at=position+vel*max(age,0.0); vec3 w;
  if(mode==0) w=at+vec3(off.x*s,off.y*(cur==2||cur==1?1.0:s),off.z*s);
  else if(mode==1) w=at+(camRight*off.x+camUp*off.y)*s;
  else if(mode==2){ vec3 rt=normalize(vec3(camRight.x,0.0,camRight.z)); w=at+rt*off.x*(cur==3?1.0:s)+vec3(0.0,off.y*s,0.0)+camUp*0.0; w.y+=0.0; }
  else { vec3 ax=off; float wd=length(ax); vec3 sd=normalize(cross(ax/max(wd,1e-4),eye-at)); w=at+sd*wd*(look.x*2.0-1.0)*s; }
  vLook=look; vColor=tint; vK=vec2(k,age);
  gl_Position=(k<0.0||k>=1.0)?vec4(2.0,2.0,2.0,1.0):viewProjection*vec4(w,1.0);
}`;

Effect.ShadersStore['fxAirFragmentShader'] = `
precision highp float;
uniform float now;
varying vec4 vLook; varying vec4 vColor; varying vec2 vK;
${NOISE}
float ln(float d,float w){ return smoothstep(w,w*0.55,d); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.0,1.0)); }
float disc(vec2 p,float r){ return length(p)-r; }
void main(){
  vec2 uv=vLook.xy; vec2 p=uv*2.0-1.0; int pat=int(vLook.z+0.5); float sd=vLook.w; float k=vK.x; float age=vK.y;
  float t=now+sd*13.0; float r=length(p); float an=atan(p.y,p.x);
  float a=0.0,h=0.0,solid=0.2; float fade=1.0-smoothstep(0.6,1.0,k);
  bool glyph=false; float g=9.0; // g = distancia con signo del glifo
  if(pat==0){ a=pow(max(0.0,1.0-r),1.8); h=a; solid=0.0; }
  else if(pat==1){ float f=floor(t*22.0); float z=uv.y*7.0; float x=(mix(h21(vec2(floor(z),f)),h21(vec2(floor(z)+1.0,f)),fract(z))-0.5)*1.1*smoothstep(0.0,0.12,uv.y)*smoothstep(1.0,0.88,uv.y); float dd=abs(p.x-x); a=ln(dd,0.2)+0.5*smoothstep(0.75,0.0,dd); h=ln(dd,0.2); solid=0.25; fade=1.0-smoothstep(0.35,1.0,k); }
  else if(pat==2){ float y=uv.y; float sway=(sin(y*5.0-t*7.0+sd*20.0)*0.22+(fbm(vec2(sd*9.0,y*2.6-t*2.4))-0.5)*0.7)*y; float x=p.x-sway; float w=0.8*pow(max(0.0,sin(3.1416*pow(clamp(y,0.0,1.0),0.55))),0.8)*(1.0-0.35*y); float side=0.34*sqrt(max(0.0,1.0-pow((y-0.24)/0.24,2.0))); float m=max(w-abs(x),max(side-abs(p.x-0.42),side*0.8-abs(p.x+0.45))); m+=(fbm(vec2(uv.x*4.0+sd*7.0,y*3.0-t*3.0))-0.5)*0.22*step(0.0,m); a=smoothstep(0.0,0.12,m); h=smoothstep(0.12,0.42,m)*(1.0-y*0.7)-0.25*y; solid=0.6; }
  else if(pat==3){ float n=fbm(vec2(uv.x*4.0+sd*5.0,uv.y*3.0-t*3.2)); float w=0.42+0.5*uv.y*uv.y; float m=w-abs(p.x)+ (n-0.5)*0.4; float top=smoothstep(1.0,0.72,uv.y+(n-0.5)*0.35); a=smoothstep(0.0,0.1,m)*top; h=smoothstep(0.55,0.75,n)+smoothstep(0.7,0.95,uv.y)*0.5; solid=0.85; }
  else if(pat==4){ float y=uv.y+sin(uv.x*6.283+sd*6.0)*0.07; float s1=sin(uv.x*9.0-t*9.0+y*14.0+sd*9.0); float l=smoothstep(0.5,1.0,s1)*smoothstep(0.0,0.2,uv.y)*smoothstep(1.0,0.5,uv.y); a=l*0.9; h=0.3+l*0.6; solid=0.4; }
  else if(pat==30){ float y=uv.y*2.0-1.0; vec2 q=vec2(p.x,y); float m=9.0; for(int i=0;i<7;i++){ float b=(float(i)+h21(vec2(float(i),sd))*0.7)*0.8976; vec2 n=vec2(cos(b),sin(b)); m=min(m,0.68+0.26*h21(vec2(sd,float(i)+3.0))-dot(q,n)); } a=smoothstep(0.0,0.05,m); float f1=dot(q,vec2(0.5,0.86))+(h21(vec2(sd,9.0))-0.5)*0.3; float f2=dot(q,vec2(0.92,-0.3))+0.1; h=f1>0.22?0.32:(f2>0.0?-0.6:-0.15); h-=(1.0-smoothstep(0.05,0.12,m))*0.7; solid=1.0; fade=1.0-smoothstep(0.85,1.0,k); }
  else if(pat==5){ float w=(1.0-uv.y); float m=w*0.92-abs(p.x); a=smoothstep(0.0,0.05,m); float face=step((vn(vec2(uv.y*4.0,sd*7.0))-0.5)*0.3,p.x); float rim=1.0-smoothstep(0.05,0.13,m); h=mix(0.75,0.05,face)-rim*0.9; solid=1.0; fade=1.0-smoothstep(0.85,1.0,k); }
  else if(pat==6){ float sh=ln(abs(p.x),0.13)*step(0.1,uv.y)*step(uv.y,0.84); float hd=smoothstep(0.0,0.04,(1.0-uv.y)*2.6-abs(p.x)*1.0)*step(0.74,uv.y); float fl=smoothstep(0.0,0.1,0.75-abs(p.x)-abs(uv.y-0.13-abs(p.x)*0.10)*6.0); a=max(max(sh,hd),fl); h=hd*0.9+fl*0.5; solid=1.0; float tr=ln(abs(p.x),0.5)*(1.0-uv.y)*0.35; a=max(a,tr); fade=1.0-smoothstep(0.85,1.0,k); }
  else if(pat==7){ float w=uv.y<0.38?sqrt(max(0.0,1.0-pow((uv.y-0.38)/0.38,2.0))):1.0-smoothstep(0.38,1.0,uv.y); float m=w*0.8-abs(p.x); a=smoothstep(0.0,0.14,m); h=smoothstep(0.5,0.1,length(p-vec2(-0.25,-0.35)))+0.15; solid=0.8; fade=1.0-smoothstep(0.8,1.0,k); }
  else if(pat==8){ float bend=p.x+0.22*p.y*p.y; float w=0.42*sqrt(max(0.0,1.0-p.y*p.y)); float m=w-abs(bend); a=smoothstep(0.0,0.06,m); float rib=ln(abs(bend),0.07); float brb=step(0.7,fract(p.y*5.0+abs(bend)*3.0)); h=rib*0.9+0.25-brb*0.35; solid=1.0; }
  else if(pat==9){ float n=fbm(p*1.5+sd*9.0+vec2(0.0,-age*0.5)); float m=1.0-r-(n-0.3)*0.75-k*0.35; a=smoothstep(0.0,0.3,m)*0.62; h=n*0.5-0.2+p.y*0.25; solid=0.92; fade=smoothstep(0.0,0.12,k)*(1.0-smoothstep(0.45,1.0,k)); }
  else if(pat==10){ float ra=0.45+0.55*pow(abs(cos(an*4.0+sd*6.0)),6.0)+0.15*sin(an*13.0+sd*20.0); float m=ra*(0.55+0.45*k)-r; float hole=smoothstep(0.0,0.2,r-k*0.75); a=smoothstep(0.0,0.12,m)*hole; h=smoothstep(0.1,0.5,m); solid=0.55; fade=1.0-smoothstep(0.4,1.0,k); }
  else if(pat==11){ float cr=0.72+0.2*sin(uv.x*25.0+sd*9.0-t*3.0)*vn(vec2(uv.x*9.0,sd)); float m=cr-uv.y; float foam=smoothstep(0.2,0.05,m)*step(0.0,m); a=smoothstep(0.0,0.03,m)*(0.45+0.35*uv.y)+foam*0.4; h=foam+smoothstep(0.75,0.95,vn(vec2(uv.x*14.0,uv.y*4.0+t*3.0)))*0.5; solid=0.75; }
  else if(pat==12){ float w=clamp(k*2.4,0.0,1.3); float back=w-0.75; float lead=smoothstep(w,w-0.05,uv.x)*smoothstep(back,back+0.5,uv.x); float th=sin(clamp(uv.x,0.0,1.0)*3.1416); float m=th*0.95-abs(1.0-uv.y*1.0)*1.0; a=lead*smoothstep(0.0,0.12,uv.y-(1.0-th*0.9))*(1.0-smoothstep(0.96,1.0,uv.y)); h=smoothstep(0.55,0.95,uv.y); solid=0.55; fade=1.0-smoothstep(0.55,1.0,k); }
  else if(pat==13){ float s1=sin(uv.y*22.0-t*7.0)*0.4; float d1=abs(p.x-s1),d2=abs(p.x+s1); float m=max(ln(d1,0.22),ln(d2,0.22)); a=m+0.25*smoothstep(1.0,0.0,abs(p.x)); h=ln(d1,0.22)*0.9; solid=0.35; }
  else if(pat==14){ float s1=sin(uv.y*16.0+sd*5.0)*0.3; float st=ln(abs(p.x-s1),0.2); float z=fract(uv.y*6.0); float side=step(0.5,fract(uv.y*3.0))*2.0-1.0; vec2 q=vec2((p.x-s1-side*0.42)*1.5,(z-0.5)*1.5); float lf=smoothstep(0.55,0.42,length(q)); a=max(st,lf); h=lf*0.35-st*0.55; solid=1.0; a*=smoothstep(0.0,0.02,k*2.2-uv.y); }
  else if(pat==15){ float z=fract(uv.y*9.0)*2.0-1.0; float od=mod(floor(uv.y*9.0),2.0); vec2 q=vec2(p.x*(od>0.5?2.6:1.1),z*0.9); float m=abs(length(q)-0.66); a=ln(m,0.36); h=0.35-m; solid=1.0; }
  else if(pat==16){ // Greca de mola en banda.
    vec2 q=vec2(fract(uv.x*10.0+sd),uv.y); float bx=max(abs(q.x-0.5),abs(q.y-0.5)); float b=fract(bx*6.0+0.12); float bars=step(0.5,b); float lim=ln(abs(uv.y-0.5),0.62); a=(0.3+0.7*bars)*lim; h=bars*0.35+step(bx,0.09); solid=0.7; }
  else if(pat==27){ glyph=true; g=min(abs(r-0.62)-0.07,max(min(abs(p.x),abs(p.y))-0.06,abs(r-0.72)-0.24)); g=min(g,r-0.1); }
  else if(pat==17){ glyph=true; float w=p.y>-0.1?0.68:0.68*sqrt(max(0.0,1.0-pow((p.y+0.1)/0.8,2.0))); float o=max(abs(p.x)-w,p.y-0.72); g=o; h=step(0.0,-o-0.14)*step(abs(p.x)*step(abs(p.y-0.05),0.5)+0.0,0.12)*0.7+step(0.0,-o-0.14)*step(abs(p.y-0.05),0.12)*0.7; }
  else if(pat==18){ glyph=true; float lens=max(length(p-vec2(0.0,-0.55))-0.98,length(p+vec2(0.0,-0.55))-0.98); g=max(lens,-(max(length(p-vec2(0.0,-0.55))-0.84,length(p+vec2(0.0,-0.55))-0.84))); g=min(g,abs(r-0.24)-0.09); h=step(r,0.1); }
  else if(pat==19){ glyph=true; g=r-0.44; float ray=abs(fract(an*1.2732+age*0.12)-0.5)*2.0; g=min(g,max(r-0.92,max(0.5-r,ray-1.4*(0.95-r)))); h=step(abs(r-0.28),0.06)*0.8; }
  else if(pat==20){ glyph=true; g=min(max(abs(p.x)-0.2,abs(p.y)-0.68),max(abs(p.y)-0.2,abs(p.x)-0.68)); h=0.35; }
  else if(pat==21){ glyph=true; float s=fract((an+age*5.0)*0.15915-r*1.5); g=max((abs(s-0.5)-0.17)*0.5,r-0.92); }
  else if(pat==22){ glyph=true; float y=fract(p.y*0.8+0.5-age*1.0); float q=abs(y-0.5+abs(p.x)*0.42-0.12); g=max(q-0.11,max(abs(p.x)-0.66,abs(p.y)-0.95)); }
  else if(pat==23){ glyph=true; float s=mod(an+1.5708+age*1.2,1.25664)-0.62832; g=r*cos(s)*1.0+abs(sin(s))*r*0.72-0.42*1.0; }
  else if(pat==24){ glyph=true; g=abs(r-0.72)-0.1; g=min(g,seg(p,vec2(0.0),vec2(0.0,0.5))-0.07); float q=-age*6.0; g=min(g,seg(p,vec2(0.0),0.42*vec2(cos(q),sin(q)))-0.07); }
  else if(pat==25){ glyph=true; g=length(p*vec2(0.85,1.0)-vec2(0.0,-0.28))-0.4; g=min(g,disc(p-vec2(-0.58,0.16),0.18)); g=min(g,disc(p-vec2(-0.22,0.5),0.2)); g=min(g,disc(p-vec2(0.22,0.5),0.2)); g=min(g,disc(p-vec2(0.58,0.16),0.18)); }
  else if(pat==26){ // Careta de diablito: cuernos, ojos y colmillos.
    glyph=true; vec2 q=vec2(abs(p.x),p.y); g=max(length((q-vec2(0.0,-0.12))*vec2(1.15,0.9))-0.58,-9.0); g=min(g,max(length(q-vec2(0.42,0.5))-0.42,-(length(q-vec2(0.22,0.62))-0.42))); float eyes=length((q-vec2(0.24,0.0))*vec2(0.8,1.5))-0.15; float mouth=max(abs(p.y+0.42)-0.08,abs(p.x)-0.3); g=max(g,-min(eyes,mouth)); h=step(abs(p.x)*1.5+abs(p.y-0.22)*1.0,0.14)*0.8; }
  else if(pat==28){ glyph=true; vec2 q=vec2(p.x,p.y); float w=0.62-0.22*(0.5-0.5*q.y); g=max(abs(q.x)-w,abs(q.y+0.1)-0.52); g=min(g,length((q-vec2(0.0,0.42))*vec2(1.0,2.4))-0.62); h=step(length((q-vec2(0.0,0.42))*vec2(1.0,2.4)),0.48)*0.8+step(abs(abs(fract(q.x*2.2)-0.5)-0.25+q.y*0.1),0.07)*0.6*step(q.y,0.2); }
  else if(pat==29){ glyph=true; float s=mod(an+age*0.8,1.0472)-0.5236; vec2 q=r*vec2(cos(s),abs(sin(s))); g=max(q.y-0.075,q.x-0.86); g=min(g,seg(q,vec2(0.45,0.0),vec2(0.68,0.24))-0.06); }
  else if(pat==31){ float z=fract(uv.x*14.0)*2.0-1.0; float m=(1.0-uv.y)*0.95-abs(z+ (uv.y*0.6)); a=smoothstep(0.0,0.1,m); h=step(0.0,z)*0.55-0.35; solid=1.0; }
  else if(pat==32){ glyph=true; float y=p.y+sin(p.x*5.0-t*12.0)*0.13; g=length(vec2(p.x*0.62,y*1.9))-0.5; g=min(g,max(abs(y)-(-p.x-0.55)*0.9,max(-p.x-0.98,p.x+0.5))); h=step(length(vec2(p.x-0.45,y-0.06)),0.08); }
  else if(pat==33){ glyph=true; float fl=sin(t*16.0)*0.35; vec2 q=vec2(abs(p.x),p.y-abs(p.x)*fl); g=max(abs(q.y-0.12*sin(q.x*3.1))-0.17*(1.0-q.x),q.x-0.95); g=min(g,length(p*vec2(2.6,1.2))-0.46); }
  else if(pat==35){ float w=(1.0-uv.y); float jag=(vn(vec2(uv.y*7.0+sd*31.0,sd*9.0))-0.5)*0.35; float m=w*0.8+0.12*step(uv.y,0.9)*w+jag*w-abs(p.x+sin(uv.y*4.0+sd*6.0)*0.12*uv.y); a=smoothstep(0.0,0.05,m); float face=step((vn(vec2(uv.y*4.0,sd*7.0))-0.5)*0.4,p.x); h=mix(0.25,-0.45,face)-(1.0-smoothstep(0.05,0.13,m))*0.6; solid=1.0; fade=1.0-smoothstep(0.85,1.0,k); }
  else { float dd=abs(p.x); a=ln(dd,0.4)+0.4*smoothstep(1.0,0.0,dd); h=ln(dd,0.4); a*=0.65+0.35*sin(uv.y*30.0-t*18.0); solid=0.3; }
  vec3 core=mix(vColor.rgb,vec3(1.0),0.62); vec3 dark=vColor.rgb*0.22;
  if(glyph){ float in1=smoothstep(0.03,-0.03,g); float rim=smoothstep(0.17,0.08,g); a=max(in1,rim*0.75); float hh=h; h=in1>0.5?(0.3+hh*0.7):-0.9; solid=0.95; }
  h=clamp(h,-1.0,1.0); vec3 col=h>0.0?mix(vColor.rgb,core,h):mix(vColor.rgb,dark,-h);
  float al=clamp(a,0.0,1.0)*fade*vColor.a; if(al<0.004) discard;
  gl_FragColor=vec4(col*al,al*solid);
}`;
