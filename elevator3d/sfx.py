import numpy as np, wave
SR=44100; D=77.0; N=int(SR*D); out=np.zeros(N)
rs=np.random.RandomState(3)
def add(sig,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(sig)); 
    if i<N: out[i:j]+=sig[:j-i]*g
def env(n,a=0.005,r=0.2):
    t=np.arange(n)/SR; e=np.minimum(1,t/a)*np.exp(-t/r); return e
def tone(f,dur,r=0.3,a=0.005):
    n=int(dur*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*f*t)*env(n,a,r)
def noise(dur): return rs.randn(int(dur*SR))
def lp(x,a):  # one-pole lowpass
    y=np.zeros_like(x); s=0
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def lpf(x,cut):
    a=1-np.exp(-2*np.pi*cut/SR); 
    from itertools import accumulate
    return lp(x,a)
def thud(dur=0.35,f=60,g=1):
    n=int(dur*SR); t=np.arange(n)/SR; fr=f*(1+1.5*np.exp(-t/0.03)); ph=2*np.pi*np.cumsum(fr)/SR
    return (np.sin(ph)*env(n,0.002,dur/3)+lpf(noise(dur),900)*env(n,0.001,0.04)*0.6)*g
def step(g=0.35,heavy=False):
    s=lpf(noise(0.12),500 if heavy else 900)*env(int(0.12*SR),0.002,0.03); return s*g
def slide(dur):
    n=int(dur*SR); s=lpf(noise(dur),700); w=np.sin(np.linspace(0,np.pi,n)); return s*w*0.25
def click(): return (lpf(noise(0.03),4000)*env(int(0.03*SR),0.0005,0.006))*0.6+tone(2200,0.03,0.01)*0.1
# ambience night
amb=lpf(noise(5.9),300)*0.05; add(amb*np.linspace(1,0.2,len(amb)),0)
for k in range(30):  # crickets
    t0=0.1+k*0.19; 
    if t0<5.6: add(tone(4200,0.05,0.02)*0.03,t0)
for t in np.arange(2.4,5.5,0.42): add(step(0.12),t)
for t in np.arange(5.85,6.8,0.36): add(step(0.4),t)
add(click(),7.1)
add(tone(1318,0.9,0.5)*0.22+tone(1318*2,0.9,0.3)*0.04,8.5); add(tone(1046,1.0,0.6)*0.22,8.85)
add(slide(0.9),8.6)
for t in np.arange(10.2,10.9,0.34): add(step(0.4),t)
add(slide(1.4),11.1); add(thud(0.3,90,0.7),12.78); add(slide(0.6),13.0)
for t in np.arange(13.9,16.5,0.5): add(step(0.55,True),t)
add(slide(0.8),16.9); add(thud(0.25,70,0.35),17.7)
add(click(),21.85); add(tone(1760,0.15,0.08)*0.12,21.86)
hd=8.0; n=int(hd*SR); tt=np.arange(n)/SR
hum=(np.sin(2*np.pi*55*tt)*0.5+np.sin(2*np.pi*110*tt)*0.25+lpf(noise(hd),200)*0.6)*0.12
hum*=np.minimum(1,tt/0.6)*np.minimum(1,(hd-tt)/0.05); add(hum,22.0)
for t in [23.85,25.35,26.6]: add(tone(1568,0.25,0.12)*0.1,t)
bz=noise(0.8)*(np.sin(2*np.pi*100*np.arange(int(0.8*SR))/SR)>0.3)*0.12; add(lpf(bz,3000),28.9)
add(thud(0.6,45,1.0),29.7); add(thud(0.5,55,1.2),30.15); add(lpf(noise(0.4),2500)*env(int(0.4*SR),0.001,0.12)*0.3,30.15)
add(click()*0.6,31.6); add(tone(660,0.18,0.08)*0.18,32.85); add(tone(440,0.3,0.15)*0.18,33.05)
add(click(),34.5)
for t in np.arange(34.55,35.4,0.28): add(tone(950,0.12,0.05)*0.12,t)
add(lpf(noise(1.0),5000)*0.03,35.4)
# tension drone 36.5 -> 60.2
dd=23.7; n=int(dd*SR); tt=np.arange(n)/SR
dr=(np.sin(2*np.pi*41*tt)+0.7*np.sin(2*np.pi*41.6*tt)+0.4*np.sin(2*np.pi*82.3*tt))*0.07+lpf(noise(dd),150)*0.25*0.07
dr*=np.minimum(1,tt/2)*np.minimum(1,(dd-tt)/0.3)*(1+0.6*np.minimum(1,tt/dd)); add(dr,36.5)
add(thud(1.2,38,1.0),38.38)
sh=np.sin(2*np.pi*3400*np.arange(int(0.8*SR))/SR)*env(int(0.8*SR),0.002,0.25)*0.12+lpf(noise(0.8),6000)*env(int(0.8*SR),0.001,0.05)*0.1; add(sh,43.35)
def creak(dur=0.7):
    n=int(dur*SR); t=np.arange(n)/SR; f=180+80*np.sin(2*np.pi*1.3*t); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sign(np.sin(ph))*0.5+np.sin(ph*2.01)*0.4; s*= (np.sin(2*np.pi*22*t)>0)*0.6+0.4
    return lpf(s,1800)*np.sin(np.linspace(0,np.pi,n))*0.25
for t in [49.85,50.6,51.3]: add(creak(0.7),t); add(thud(0.25,120,0.4),t)
wh=lpf(noise(0.5),1200)*np.linspace(0,1,int(0.5*SR))*0.4; add(wh,52.85); add(thud(0.9,40,1.4),53.3); add(thud(0.6,50,1.1),54.0)
for t in np.arange(55.0,60.2,0.8): add(thud(0.18,50,0.7),t); add(thud(0.18,46,0.5),t+0.22)
for k in range(11): add(click()*0.9+tone(1200,0.03,0.02)*0.08,60.45+k)
add(lpf(noise(0.7),2000)*np.linspace(0,1,int(0.7*SR))*0.25,70.2); add(thud(1.5,45,1.0),70.85)
add(thud(1.8,40,1.0),74.8); add(tone(220,2.0,0.9)*0.08,74.8)
out=np.tanh(out*1.2)*0.85
w=wave.open('sfx.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
print('ok', np.abs(out).max())
