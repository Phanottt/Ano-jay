// Golden Gate titan: rough POV animation reference. CPU SDF raymarcher, no dependencies.
// Usage: titan WIDTH HEIGHT FPS [still_time]   -> raw RGB24 frames on stdout
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

struct V { float x=0,y=0,z=0; };
static V operator+(V a,V b){return {a.x+b.x,a.y+b.y,a.z+b.z};}
static V operator-(V a,V b){return {a.x-b.x,a.y-b.y,a.z-b.z};}
static V operator*(V a,float s){return {a.x*s,a.y*s,a.z*s};}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static float len(V a){return std::sqrt(dot(a,a));}
static V norm(V a){return a*(1.f/(len(a)+1e-9f));}
static V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static float clampf(float x,float a,float b){return x<a?a:x>b?b:x;}
static float mixf(float a,float b,float t){return a+(b-a)*t;}
static V mixv(V a,V b,float t){return a+(b-a)*t;}
static float smooth(float a,float b,float x){float t=clampf((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static float hashf(float n){float s=std::sin(n*127.1f)*43758.5453f;return s-std::floor(s);}

// ---------- timeline (seconds) ----------
const float T_DOOR=7.0f, T_OUT=8.0f, T_STOOD=10.0f, T_LOOKUP=15.0f, T_SWING=20.6f, T_HIT=22.4f, T_END=28.0f;
const float THUDS[]={10.4f,11.9f,13.3f,14.6f,15.9f,17.2f,18.5f,19.8f};
const float Z_HIT=55.f;   // where the foot lands
const float SEG=8.f;      // deck segment length

static float shake(float t){
    float s=0;
    for(int i=0;i<8;i++){float d=t-THUDS[i]; if(d>0) s+=(0.25f+0.11f*i)*std::exp(-d*4.5f);}
    if(t>T_HIT) s+=2.2f*std::exp(-(t-T_HIT)*0.8f)+0.5f;
    return s;
}
static float breakTime(float zc){ // when the deck segment centred at zc gives way
    float d=std::fabs(zc-Z_HIT);
    if(d<10) return T_HIT;
    return T_HIT+0.15f+(d-10)/(zc<Z_HIT?17.f:45.f)+hashf(zc)*0.25f;
}
static float fallDist(float t,float zc){float d=t-breakTime(zc); return d>0?5.5f*d*d:0;}
static float cableY(float z){ // main cable height; towers at z=170 and z=-230
    float u=(z+30)/200.f;
    if(std::fabs(u)<=1) return 6+144*u*u;
    return 150-std::min(146.f,(std::fabs(u)-1)*200*0.75f);
}

// ---------- scene objects, rebuilt every frame ----------
struct Car { V p; float ang, roll; int col; };
static std::vector<Car> cars;
struct Cap { V a,b; float ra,rb; };
static std::vector<Cap> legs;
static V legC; static float legR;
static float T;

static float sdBox(V p,V b){
    V q={std::fabs(p.x)-b.x,std::fabs(p.y)-b.y,std::fabs(p.z)-b.z};
    V m={std::max(q.x,0.f),std::max(q.y,0.f),std::max(q.z,0.f)};
    return len(m)+std::min(std::max(q.x,std::max(q.y,q.z)),0.f);
}
static float sdCap(V p,const Cap&c){
    V pa=p-c.a, ba=c.b-c.a; float h=clampf(dot(pa,ba)/(dot(ba,ba)+1e-6f),0,1);
    return len(pa-ba*h)-mixf(c.ra,c.rb,h);
}
static float smin(float a,float b,float k){float h=clampf(0.5f+0.5f*(b-a)/k,0,1);return mixf(b,a,h)-k*h*(1-h);}

enum Mat { M_NONE=0,M_ROAD,M_STEEL,M_WATER,M_TITAN,M_GLASS,M_TAIL,M_TIRE,M_CAR0 };

static void carSDF(V p,const Car&c,float&best,int&mat){
    V q=p-c.p;
    float bound=len(q)-3.6f; if(bound>best){return;}
    float cs=std::cos(c.ang),sn=std::sin(c.ang);
    q={cs*q.x-sn*q.z,q.y,sn*q.x+cs*q.z};
    float cr=std::cos(c.roll),sr=std::sin(c.roll);
    q={q.x,cr*q.y-sr*q.z,sr*q.y+cr*q.z};
    float body=sdBox(q-V{0,0.72f,0},{0.82f,0.24f,2.05f})-0.12f;
    float cab=sdBox(q-V{0,1.28f,-0.25f},{0.68f,0.24f,0.95f})-0.14f;
    V w={std::fabs(q.x)-0.82f,q.y-0.38f,std::fabs(q.z)-1.35f};
    float wheel=std::max(std::sqrt(w.y*w.y+w.z*w.z)-0.38f,std::fabs(w.x)-0.16f);
    float tail=sdBox({std::fabs(q.x)-0.6f,q.y-0.8f,q.z+2.17f},{0.18f,0.07f,0.04f});
    if(body<best){best=body;mat=M_CAR0+c.col;}
    if(cab<best){best=cab;mat=(q.y>1.18f&&q.y<1.52f)?M_GLASS:M_CAR0+c.col;}
    if(wheel<best){best=wheel;mat=M_TIRE;}
    if(tail<best){best=tail;mat=M_TAIL;}
}

static float mapScene(V p,int&mat){
    float best=1e9f; mat=M_NONE;
    auto put=[&](float d,int m){if(d<best){best=d;mat=m;}};
    put(p.y+60.f,M_WATER);

    // deck: independent segments that drop and tilt once broken
    if(p.y<12){
        int k0=(int)std::floor(p.z/SEG);
        for(int k=k0-1;k<=k0+1;k++){
            float zc=(k+0.5f)*SEG, f=fallDist(T,zc), age=std::max(0.f,T-breakTime(zc));
            V q={p.x,p.y+f,p.z-zc};
            if(f>0){
                float a=(hashf(k*3.1f)-0.5f)*std::min(age*0.9f,1.1f), b=(hashf(k*7.7f)-0.5f)*std::min(age*0.5f,0.6f);
                float c=std::cos(a),s=std::sin(a); q={q.x,c*q.y-s*q.z,s*q.y+c*q.z};
                c=std::cos(b);s=std::sin(b); q={c*q.x-s*q.y,s*q.x+c*q.y,q.z};
            }
            float half=SEG*0.5f-(f>0?0.25f:0.f);
            put(sdBox(q-V{0,-0.7f,0},{13.5f,0.7f,half}),M_ROAD);
            put(sdBox(q-V{0,-4.f,0},{11.f,0.35f,half}),M_STEEL);
            V g={std::fabs(q.x)-11.f,q.y+2.4f,q.z};
            put(sdBox(g,{0.25f,1.7f,0.25f}),M_STEEL);
            V r={std::fabs(q.x)-13.2f,q.y,q.z};
            put(sdBox(r-V{0,1.15f,0},{0.12f,0.09f,half}),M_STEEL);
            V rp={r.x,r.y-0.55f,r.z-2.f*std::floor(r.z/2.f+0.5f)};
            put(std::max(sdBox(rp,{0.07f,0.6f,0.07f}),std::fabs(q.z)-half),M_STEEL);
            V lp={std::fabs(q.x)-12.4f,q.y-4.f,q.z};
            if((k&3)==0){ put(sdBox(lp,{0.14f,4.f,0.14f}),M_STEEL); put(sdBox(lp-V{-0.5f,4.f,0},{0.7f,0.18f,0.3f}),M_STEEL); }
        }
        // never step past the next segments
        put(std::max(std::fabs(p.x)-14.f,1.5f*SEG-std::fabs(p.z-(k0+0.5f)*SEG)),M_NONE);
    }

    // main cables and suspenders (they sag where the deck is gone)
    {
        float gone=smooth(0,2.5f,T-breakTime(std::floor(p.z/24)*24+12));
        float sag=gone*14.f*std::max(0.f,1-std::fabs(p.z-Z_HIT)/150.f);
        float cy=cableY(p.z)-sag;
        float slope=(cableY(p.z+1)-cableY(p.z-1))*0.5f;
        float ax=std::fabs(p.x)-13.8f, dy=(p.y-cy)/std::sqrt(1+slope*slope);
        put((std::sqrt(ax*ax+dy*dy)-0.55f)*0.8f,M_STEEL);
        float k=std::floor(p.z/12.f+0.5f), zz=p.z-12.f*k;
        if(T<breakTime(12*k)) put(std::max(std::sqrt(ax*ax+zz*zz)-0.13f,std::max(p.y-cy,-p.y)),M_STEEL);
        else put(std::max(std::sqrt(ax*ax+zz*zz)-0.13f,std::max(p.y-cy,cy-18-p.y)),M_STEEL);
    }

    // towers
    for(float tz: {170.f,-230.f}){
        V q={std::fabs(p.x)-16.f,p.y,p.z-tz};
        float bound=std::max(std::fabs(p.z-tz)-6,std::fabs(p.x)-22);
        if(bound>best) continue;
        if(bound>2){put(bound,M_NONE);continue;}
        float w=p.y<60?2.8f:p.y<110?2.3f:1.8f;
        put(sdBox(q-V{0,47,0},{w,107,w*1.3f}),M_STEEL);
        for(float yy: {-18.f,42.f,78.f,114.f,148.f})
            put(sdBox({p.x,p.y-yy,p.z-tz},{16,3.2f,1.4f}),M_STEEL);
    }

    for(const Car&c:cars) carSDF(p,c,best,mat);

    // titan legs
    if(!legs.empty()){
        float bound=len(p-legC)-legR;
        if(bound<best){
            if(bound>8) put(bound,M_NONE);
            else{
                float d=1e9f;
                for(const Cap&c:legs) d=smin(d,sdCap(p,c),3.f);
                d+=0.22f*std::sin(p.x*0.9f+std::sin(p.y*0.23f)*2)*std::sin(p.z*0.8f)*std::sin(p.y*0.17f+1);
                put(d*0.9f,M_TITAN);
            }
        }
    }
    return best;
}

// ---------- titan animation ----------
static const V FWD={0.66f,0,-0.75f};   // titan heads down and across the bridge
static void addLeg(V foot,V hip,float bend){
    V side={-FWD.z,0,FWD.x};
    V mid=mixv(foot,hip,0.5f);
    V knee=mid+FWD*(bend*30.f);
    V ankle=foot+V{0,10,0}-FWD*4;
    V calf=mixv(ankle,knee,0.68f)-FWD*6;
    legs.push_back({hip,knee,19,9.5f});
    legs.push_back({knee+FWD*2,knee+FWD*2+V{0,-2,0},10.5f,10});
    legs.push_back({knee,calf,8.5f,11.5f});
    legs.push_back({calf,ankle,11.5f,4.5f});
    legs.push_back({ankle,foot+V{0,4,0}-FWD*7,6,5});
    legs.push_back({ankle,foot+V{0,4,0}+FWD*7,6,6});
    size_t first=legs.size()-2;           // the two foot capsules, then the toes
    for(int i=0;i<5;i++){
        float x=(i-2)*4.6f, l=20-i*1.8f;
        legs.push_back({foot+side*(x*0.6f)+V{0,3.6f,0}+FWD*6,foot+side*x+V{0,2.8f,0}+FWD*l,3.0f,2.3f});
    }
    // a raised foot tips toes-up, showing the sole before it comes down
    float pitch=0.95f*smooth(-20,55,foot.y), cs=std::cos(pitch), sn=std::sin(pitch);
    V pivot=foot+V{0,6,0};
    auto tip=[&](V&q){V d=q-pivot; float f=dot(d,FWD), u=d.y; q=q+FWD*(f*cs-u*sn-f); q.y=pivot.y+f*sn+u*cs;};
    for(size_t i=first;i<legs.size();i++){tip(legs[i].a);tip(legs[i].b);}
}
static V lerpKeys(float t,const float(*k)[4],int n){
    if(t<=k[0][0]) return {k[0][1],k[0][2],k[0][3]};
    for(int i=1;i<n;i++) if(t<k[i][0]){
        float u=(t-k[i-1][0])/(k[i][0]-k[i-1][0]); u=u*u*(3-2*u);
        return mixv({k[i-1][1],k[i-1][2],k[i-1][3]},{k[i][1],k[i][2],k[i][3]},u);
    }
    return {k[n-1][1],k[n-1][2],k[n-1][3]};
}
static void buildTitan(float t){
    legs.clear();
    if(t<13.5f) return;
    // stomping leg: {time, x, y, z} of the foot
    static const float A[][4]={{13.5f,-300,-70,390},{15.9f,-190,-66,265},{16.6f,-165,-25,238},{18.5f,-112,-62,180},
        {19.2f,-95,-28,160},{20.6f,-62,-48,122},{21.6f,-22,62,82},{21.95f,-10,70,68},{22.4f,0,-3,55},{23.2f,3,-34,52},{28,6,-66,48}};
    // trailing leg
    static const float B[][4]={{13.5f,-290,-66,460},{17.2f,-200,-66,335},{17.9f,-170,-30,300},{19.8f,-120,-66,215},{28,-88,-66,165}};
    V a=lerpKeys(t,A,11), b=lerpKeys(t,B,5);
    V hip={ (a.x+b.x)*0.5f, 165, (a.z+b.z)*0.5f };
    if(t>T_SWING) hip=mixv(hip,{-40,165,100},smooth(T_SWING,T_HIT,t));
    V side={-FWD.z,0,FWD.x};
    addLeg(a,hip+side*19,1.f);
    addLeg(b,hip-side*19,0.55f);
    V torso=hip+V{0,35,6};
    legs.push_back({hip+side*19,hip-side*19,21,21});
    legs.push_back({torso,torso+V{0,70,-6},30,42});
    V mn={1e9f,1e9f,1e9f},mx={-1e9f,-1e9f,-1e9f};
    for(const Cap&c:legs){
        float r=std::max(c.ra,c.rb);
        for(V v:{c.a,c.b}){
            mn={std::min(mn.x,v.x-r),std::min(mn.y,v.y-r),std::min(mn.z,v.z-r)};
            mx={std::max(mx.x,v.x+r),std::max(mx.y,v.y+r),std::max(mx.z,v.z+r)};
        }
    }
    legC=(mn+mx)*0.5f; legR=len(mx-mn)*0.5f;
}

static void buildCars(float t){
    cars.clear();
    // slow traffic creep during the first shot
    float creep=3.5f*smooth(1.0f,3.0f,t)-0.0f+2.0f*smooth(4.0f,5.8f,t);
    const float lanes[]={-9.6f,-5.8f,-2.0f,2.0f,5.8f,9.6f};
    for(int L=0;L<6;L++){
        for(int i=-8;i<=24;i++){
            float z=i*7.6f+hashf(L*31+i*7.f)*2.2f+((L*3)%5)*1.1f;
            if(L==3&&i==0) continue;                       // the player's car
            if(L==3){                                      // own lane: stop-and-go car ahead, gap behind
                if(i==1) z=8.2f+3.0f*(smooth(1,2.6f,t)-smooth(3.4f,5.6f,t));
                else if(i>1) z+=creep;
                else z-=5.f;
            } else z+=creep*(L<3?-0.6f:1.f);
            float zc=(std::floor(z/SEG)+0.5f)*SEG, age=std::max(0.f,t-breakTime(zc));
            V p={lanes[L]+(hashf(L+i*13.f)-0.5f)*0.35f,-fallDist(t,zc),z};
            float ang=(L<3?3.14159f:0)+(hashf(i*5.f+L)-0.5f)*0.04f+age*(hashf(i+L*9.f)-0.5f)*1.6f;
            float roll=age*(hashf(i*2.f+L*4.f)-0.5f)*2.0f;
            // bounce with each footstep
            for(int s=0;s<8;s++){float d=t-THUDS[s]; if(d>0&&d<0.6f) p.y+=(0.03f+0.035f*s)*std::fabs(std::sin(d*16))*std::exp(-d*6);}
            cars.push_back({p,ang,roll,(int)(hashf(i*17.f+L*3.f)*6)});
        }
    }
}

// ---------- camera ----------
struct Cam { V pos,fwd,rgt,up; float focal; };
static Cam camera(float t){
    V eye={1.62f,1.42f,-0.15f};          // driver seat
    V look={2.0f,1.3f,20};
    float out=smooth(T_OUT,T_STOOD,t);
    V stand={0.0f,1.75f,1.4f};
    V pos=mixv(eye,stand,out);
    pos.y+=0.12f*std::sin(out*3.14159f*3)*(out<1?1:0);
    if(t<T_OUT) pos.x+=0.02f*std::sin(t*1.3f);
    float gl=smooth(3.2f,4.0f,t)-smooth(5.0f,5.8f,t);   // glance out of the side window
    look=look+V{-12.f*gl,0,0};
    float side=smooth(T_DOOR-0.3f,T_DOOR+0.6f,t)-smooth(T_OUT+0.3f,T_STOOD,t);
    look=look+V{-24.f*side,-4.f*side,0};
    float glance=smooth(10.9f,11.6f,t)-smooth(12.4f,13.2f,t); // look around after the first thud
    look=look+V{11.f*glance,-3.f*glance,0};
    float up=smooth(T_LOOKUP,18.0f,t);
    look=mixv(look,V{-19,14,40},up);
    up=smooth(19.6f,21.5f,t); look=mixv(look,V{-10,34,60},up);
    float down=smooth(21.9f,22.45f,t); look=mixv(look,V{0,7,55},down);
    // collapse: the ground under the viewer gives way
    float zc=(std::floor(stand.z/SEG)+0.5f)*SEG;
    float tb=breakTime(zc), age=std::max(0.f,t-tb);
    if(t>T_HIT) pos.z-=1.0f*smooth(T_HIT,tb,t);
    float f=fallDist(t,zc); pos.y-=f; look.y-=f*0.45f;
    look.y+=age*age*14;
    float s=shake(t);
    V j={std::sin(t*47.f)+0.5f*std::sin(t*91.f),std::sin(t*53.f+2)+0.5f*std::sin(t*77.f),std::sin(t*39.f)};
    pos=pos+V{j.x*0.035f*s,j.y*0.06f*s,0};
    look=look+V{j.z*0.25f*s,j.y*0.3f*s,0};
    Cam c; c.pos=pos; c.fwd=norm(look-pos);
    // x is mirrored so that screen-right is world -x when facing +z
    V r=norm(cross(c.fwd,V{0,1,0}));
    V u=cross(r,c.fwd);
    float roll=j.x*0.008f*s+age*age*0.18f;
    c.rgt=r*std::cos(roll)+u*std::sin(roll);
    c.up=u*std::cos(roll)-r*std::sin(roll);
    c.focal=mixf(1.05f,0.95f,out);
    return c;
}

// ---------- shading ----------
static float noise2(float x,float y){
    float ix=std::floor(x),iy=std::floor(y),fx=x-ix,fy=y-iy;
    fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
    auto h=[](float a,float b){return hashf(a+b*57.f);};
    return mixf(mixf(h(ix,iy),h(ix+1,iy),fx),mixf(h(ix,iy+1),h(ix+1,iy+1),fx),fy);
}
static V skyColor(V rd){
    float n=noise2(rd.x*4+T*0.05f,rd.y*7)*0.6f+noise2(rd.x*11-T*0.08f,rd.y*17)*0.4f;
    V c=mixv({0.60f,0.63f,0.66f},{0.46f,0.51f,0.57f},clampf(rd.y*1.6f,0,1));
    return c*(0.93f+0.14f*n);
}
static V render(const Cam&c,V rd){
    V ro=c.pos; float t=0.05f; int mat=M_NONE; bool hit=false;
    for(int i=0;i<160&&t<750;i++){
        V p=ro+rd*t; int m; float d=mapScene(p,m);
        if(d<0.001f+t*0.0009f&&m!=M_NONE){hit=true;mat=m;break;}
        t+=std::max(d,0.004f+t*0.0006f);
    }
    V sky=skyColor(rd), col=sky;
    if(hit){
        V p=ro+rd*t; float e=0.01f+t*0.0008f; int m;
        V n=norm({mapScene(p+V{e,0,0},m)-mapScene(p-V{e,0,0},m),
                  mapScene(p+V{0,e,0},m)-mapScene(p-V{0,e,0},m),
                  mapScene(p+V{0,0,e},m)-mapScene(p-V{0,0,e},m)});
        V base={0.3f,0.3f,0.3f};
        static const V paint[6]={{0.75f,0.76f,0.78f},{0.08f,0.09f,0.11f},{0.45f,0.06f,0.05f},{0.08f,0.17f,0.34f},{0.33f,0.36f,0.39f},{0.62f,0.48f,0.10f}};
        switch(mat){
            case M_ROAD:{
                base={0.13f,0.135f,0.145f};
                base=base*(0.85f+0.3f*noise2(p.x*3,p.z*3));
                float ax=std::fabs(p.x);
                bool dash=std::fmod(std::fmod(p.z,6)+6,6)<3 && (std::fabs(ax-3.9f)<0.09f||std::fabs(ax-7.7f)<0.09f);
                if(n.y>0.6f&&dash) base={0.7f,0.7f,0.68f};
                if(n.y>0.6f&&std::fabs(ax-0.18f)<0.08f) base={0.75f,0.55f,0.08f};
                if(ax>11.9f) base={0.34f,0.32f,0.31f};
            } break;
            case M_STEEL: base={0.72f,0.21f,0.09f}; break;
            case M_WATER: base={0.12f,0.18f,0.21f}; base=base*(0.8f+0.5f*noise2(p.x*0.12f+T*0.4f,p.z*0.2f)); break;
            case M_TITAN:{
                float fib=noise2(p.x*0.9f+p.z*0.7f,p.y*0.09f);
                base=V{0.20f,0.13f,0.11f}*(0.6f+0.8f*fib);
            } break;
            case M_GLASS: base={0.06f,0.09f,0.12f}; break;
            case M_TAIL: base={0.9f,0.03f,0.02f}; break;
            case M_TIRE: base={0.03f,0.03f,0.035f}; break;
            default: base=paint[(mat-M_CAR0)%6];
        }
        V L=norm({-0.4f,0.8f,-0.45f});
        float dif=std::max(0.f,dot(n,L));
        float amb=0.55f+0.35f*n.y;
        int mm; float ao=clampf(mapScene(p+n*0.6f,mm)/0.6f,0.35f,1.f);
        col={base.x*(amb*ao+dif*0.55f),base.y*(amb*ao+dif*0.56f),base.z*(amb*ao+dif*0.6f)};
        float spec=std::pow(std::max(0.f,dot(n,norm(L-rd))),40.f);
        if(mat>=M_CAR0||mat==M_GLASS||mat==M_WATER) col=col+V{1,1,1}*(spec*0.35f);
        if(mat==M_TAIL) col=base*1.15f;
        // fog with drifting banks; the titan is let through slightly so its shape reads
        float dens=mat==M_TITAN?0.0052f:0.0088f;
        float bank=0.75f+0.5f*noise2((ro.x+rd.x*t*0.5f)*0.04f+T*0.25f,(ro.z+rd.z*t*0.5f)*0.04f);
        float fog=1-std::exp(-t*dens*bank);
        col=mixv(col,sky,fog);
    }
    // headlight / tail-light glow in the mist
    for(const Car&cr:cars){
        V g=cr.p+V{0,0.8f,cr.p.x<0?-2.2f:-2.2f};
        V oc=g-ro; float along=dot(oc,rd);
        if(along<2||along>t||along>110||cr.p.x<0) continue;
        float d2=dot(oc,oc)-along*along;
        col=col+V{0.8f,0.08f,0.04f}*(std::exp(-d2*3.5f)*0.45f*std::exp(-along*0.012f));
    }
    // dust burst and water spray at the impact
    if(T>T_HIT){
        float a=T-T_HIT;
        for(int i=0;i<26;i++){
            V g={(hashf(i*3.f)-0.5f)*36*(1+a*0.5f), hashf(i*5.f)*14+a*(3+hashf(i)*7)-a*a*1.4f, Z_HIT+(hashf(i*9.f)-0.5f)*30-a*hashf(i*2.f)*6};
            float R=3+a*(2.5f+2*hashf(i*4.f));
            V oc=g-ro; float along=dot(oc,rd); if(along<1||along>t+R*0.5f) continue;
            float d2=dot(oc,oc)-along*along; if(d2>R*R) continue;
            float k=(1-d2/(R*R)); k*=k*(0.6f+0.8f*noise2(rd.x*30+i,rd.y*30-a));
            col=mixv(col,{0.50f,0.46f,0.43f},clampf(k*1.1f*std::exp(-a*0.2f),0,0.92f));
        }
        // flying debris
        for(int i=0;i<70;i++){
            V vel={(hashf(i*1.7f)-0.5f)*34,8+hashf(i*2.3f)*26,(hashf(i*3.9f)-0.62f)*34};
            V g=V{0,0,Z_HIT}+vel*a+V{0,-9.0f*a*a,0};
            float R=0.25f+hashf(i*6.1f)*0.8f;
            V oc=g-ro; float along=dot(oc,rd); if(along<0.5f||along>t) continue;
            V q=oc-rd*along;
            float cs=std::cos(a*6+i),sn=std::sin(a*6+i);
            float u=dot(q,c.rgt)*cs+dot(q,c.up)*sn, v=-dot(q,c.rgt)*sn+dot(q,c.up)*cs;
            if(std::fabs(u)<R&&std::fabs(v)<R*0.55f) col=mixv(i%3?V{0.12f,0.12f,0.13f}:V{0.55f,0.16f,0.07f},sky,1-std::exp(-along*0.008f));
        }
    }
    return col;
}

// ---------- car interior, drawn in screen space (u right, v up; height = 2) ----------
static float seg2(float u,float v,float ax,float ay,float bx,float by){
    float px=u-ax,py=v-ay,dx=bx-ax,dy=by-ay,h=clampf((px*dx+py*dy)/(dx*dx+dy*dy),0,1);
    return std::hypot(px-dx*h,py-dy*h);
}
static void interior(V&col,float u,float v,float asp,float t){
    float a=smooth(T_OUT,T_OUT+1.3f,t); if(a>=1) return;
    float door=smooth(T_DOOR,T_DOOR+1.0f,t);
    float gl=smooth(3.2f,4.0f,t)-smooth(5.0f,5.8f,t);
    float side=smooth(T_DOOR-0.3f,T_DOOR+0.6f,t);
    // the cabin slides past as the head turns and the viewer climbs out
    float x=u-gl*0.45f-side*0.55f-a*2.2f, y=v+a*1.3f+0.012f*std::sin(t*31)+shake(t)*0.01f;
    V dark={0.045f,0.045f,0.052f};
    auto paint=[&](float d,V c){float k=clampf(0.5f-d*260,0,1); col=mixv(col,c,k);};
    // roof and mirror
    paint(-(y-0.80f+0.05f*x*x*0.3f),dark);
    paint(std::max(std::fabs(x-0.18f)-0.22f,std::fabs(y-0.66f)-0.075f)-0.02f,{0.02f,0.02f,0.025f});
    paint(std::max(std::fabs(x-0.18f)-0.20f,std::fabs(y-0.66f)-0.055f),{0.22f,0.25f,0.29f});
    paint(seg2(x,y,0.18f,0.74f,0.2f,0.85f)-0.018f,dark);
    // A pillars; the left one swings away with the door
    float lx=x+door*1.6f;
    paint(seg2(lx,y,-asp*0.98f,-0.3f,-asp*0.66f,0.95f)-0.085f,dark);
    paint(std::max(lx+asp*0.93f+(y+0.5f)*0.12f,y+0.34f),dark);
    paint(seg2(x,y,asp*0.99f,-0.3f,asp*0.72f,0.95f)-0.10f,dark);
    paint(std::max(-(x-asp*0.97f),-10.f),dark);
    // wipers
    float sw=0.5f+0.5f*std::sin(t*1.6f);
    for(float px: {-0.75f,0.45f}){
        float ang=mixf(0.15f,1.9f,std::fmod(t,3.2f)<1.4f?std::sin(std::fmod(t,3.2f)/1.4f*3.14159f):0)+0*sw;
        paint(seg2(x,y,px,-0.47f,px+std::cos(ang)*0.72f,-0.47f+std::sin(ang)*0.72f)-0.011f,{0.02f,0.02f,0.02f});
    }
    // dashboard
    paint(y+0.47f-0.06f*std::exp(-(x+0.45f)*(x+0.45f)*6),dark*1.5f);
    paint(y+0.53f-0.06f*std::exp(-(x+0.45f)*(x+0.45f)*6),dark);
    for(int i=0;i<2;i++){
        float cx=-0.64f+i*0.36f,cy=-0.57f;
        float r=std::hypot(x-cx,y-cy);
        paint(r-0.13f,{0.02f,0.02f,0.025f});
        paint(std::fabs(r-0.115f)-0.006f,{0.35f,0.55f,0.65f});
        float an=3.9f-(i?0.9f:0.25f)-0.15f*std::sin(t*2+i);
        paint(seg2(x,y,cx,cy,cx+std::cos(an)*0.095f,cy+std::sin(an)*0.095f)-0.006f,{0.9f,0.25f,0.1f});
    }
    paint(std::max(std::fabs(x-0.42f)-0.24f,std::fabs(y+0.72f)-0.13f)-0.015f,{0.10f,0.16f,0.22f});
    // steering wheel and hands
    float cx=-0.46f,cy=-0.98f, turn=0.06f*std::sin(t*0.9f);
    float r=std::hypot(x-cx,y-cy);
    paint(std::fabs(r-0.56f)-0.052f,{0.015f,0.015f,0.018f});
    paint(seg2(x,y,cx-0.54f,cy+turn,cx+0.54f,cy-turn)-0.04f,{0.015f,0.015f,0.018f});
    paint(r-0.17f,{0.07f,0.07f,0.08f});
    if(door<0.3f) for(int s=-1;s<=1;s+=2){
        float an=1.5708f-s*0.85f+turn, hx=cx+std::cos(an)*0.56f, hy=cy+std::sin(an)*0.56f;
        paint(seg2(x,y,hx,hy,cx+s*0.72f,-1.25f)-0.085f,{0.09f,0.11f,0.16f});
        paint(seg2(x,y,hx-0.03f*s,hy+0.02f,hx+0.02f*s,hy-0.05f)-0.072f,{0.55f,0.36f,0.27f});
    }
}

int main(int argc,char**argv){
    int W=argc>1?atoi(argv[1]):640, H=argc>2?atoi(argv[2]):360, FPS=argc>3?atoi(argv[3]):24;
    float still=argc>4?atof(argv[4]):-1;
    std::vector<unsigned char> buf(W*H*3);
    int n=still>=0?1:(int)(T_END*FPS);
    for(int f=0;f<n;f++){
        T=still>=0?still:(float)f/FPS;
        buildCars(T); buildTitan(T);
        Cam c=camera(T);
        float asp=(float)W/H;
        float flash=T>T_HIT?std::exp(-(T-T_HIT)*9):0;
        float fade=smooth(0,0.8f,still>=0?1.f:T)*(1-smooth(T_END-1.6f,T_END-0.3f,T));
        #pragma omp parallel for schedule(dynamic,2)
        for(int j=0;j<H;j++) for(int i=0;i<W;i++){
            float u=(2.f*(i+0.5f)/W-1)*asp, v=1-2.f*(j+0.5f)/H;
            V rd=norm(c.fwd*(c.focal*1.45f)+c.rgt*u+c.up*v);
            V col=render(c,rd);
            interior(col,u,v,asp,T);
            float vig=1-0.13f*(u*u/(asp*asp)+v*v);
            float grain=(hashf(i*0.37f+j*1.91f+f*0.013f)-0.5f)*0.018f;
            col=mixv(col,{1,0.95f,0.88f},flash*0.75f)*(vig*fade);
            float ch[3]={col.x,col.y,col.z};
            for(int k=0;k<3;k++) buf[(j*W+i)*3+k]=(unsigned char)(clampf(ch[k]+grain*fade,0,1)*255);
        }
        fwrite(buf.data(),1,buf.size(),stdout);
        if(f%48==0) fprintf(stderr,"frame %d/%d\n",f,n);
    }
}
