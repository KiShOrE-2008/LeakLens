# Synthesised score + effects, timed to the film. Writes build/mix.wav (with narration) and build/score.wav (without).
# python audio.py 60 -> the 60 s cut (build/mix60.wav, build/score60.wav); M() turns film time into output time.
import numpy as np, wave, sys
CUT=len(sys.argv)>1 and sys.argv[1]=='60'; TAG='60' if CUT else ''; SR=48000; D=64 if CUT else 40; N=SR*D; t=np.arange(N)/SR; rs=np.random.default_rng(3); ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
def filt(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(F*(1/(1+(f/hi)**4))*((f/lo)**4/(1+(f/lo)**4) if lo else 1),len(x))
def noise(lo,hi): x=filt(rs.standard_normal(N),lo,hi); return x/np.abs(x).max()
_R=(29-1.5)/(49-1.5)
def _ease(u): return np.where(u<1.5,u-(1-_R)*u*u/3,1.5*(1+_R)/2+_R*(u-1.5))
def film(T): T=np.asarray(T,float); return np.where(T<=5,T,np.where(T>=54,T-20,np.where(T<29.5,5+_ease(np.abs(T-5)),34-_ease(np.abs(54-T))))) if CUT else T
tf=film(t); M=lambda x: float(np.interp(x,tf,t))
L=np.zeros(N);R=np.zeros(N)
def add(x,at=0,g=1,pan=0):
    i=int(at*SR); n=min(len(x),N-i); L[i:i+n]+=x[:n]*g*(1-max(pan,0)); R[i:i+n]+=x[:n]*g*(1+min(pan,0))
hz=lambda m:440*2**((m-69)/12)
# pad: one chord per shot, resolving to D major
for a,b,ch in [(0,8.6,[38,50,57,62,64,69]),(7.6,16.8,[34,46,53,57,62,65]),(15.8,24.8,[31,43,50,58,62,69]),(23.8,33,[33,45,52,57,64,69]),(32,41,[38,50,57,62,66,69,74])]:
    env=ss(a,a+1.8,tf)*(1-ss(b-1.6,b,tf)); env[tf<a]=0
    for k,m in enumerate(ch):
        for d,p in [(-.06,-.5),(.05,.5),(0,0)]:
            f=hz(m+d); s=sum(np.sin(2*np.pi*f*h*t+rs.random()*6)/h**1.7 for h in range(1,6)); add(s*env*(.75+.25*np.sin(2*np.pi*(.09+.03*k)*t+k)),0,.017*(1.5 if k==0 else 1),p)
# soft pulse
for b in np.arange(8,D-1,1.0):
    u=np.arange(int(.5*SR))/SR; add(np.sin(2*np.pi*(46*u+9*(1-np.exp(-u*30))/3))*np.exp(-u*9),b,.20 if b<M(32) else .13)
def ping(f,d=1.6,b=0): u=np.arange(int(d*3*SR))/SR; return (np.sin(2*np.pi*f*u)+.35*np.sin(2*np.pi*f*2.01*u)*np.exp(-u*4)+b*np.sin(2*np.pi*f*3.02*u)*np.exp(-u*9))*np.exp(-u*3/d)*np.minimum(1,u*400)
def echo(x,at,g,pan=0):
    for i in range(5): add(x,at+i*.27,g*.42**i,pan if i%2==0 else -pan)
def sweep(a,m,b,lo,hi,g):
    e=np.where(tf<m,ss(a,m,tf)**2,1-ss(m,b,tf)); add(noise(lo,hi)*e,0,g)
for a in (1.1,3.1): echo(ping(1174 if a<2 else 880,1.2),M(a),.055,.4)
sweep(5.4,7.5,9.0,90,900,.30); sweep(6.2,7.6,8.4,900,5000,.07)
w=noise(60,420)*(.7+.3*filt(rs.standard_normal(N),0,2)/.02*.02); add(w*ss(7.3,8.6,tf)*(1-.55*ss(16,18,tf))*(1-.6*ss(24,33,tf))*(1-ss(37.5,40,tf)),0,.17)
gur=noise(500,1700)*(.5+.5*np.sin(2*np.pi*5.3*t+3*np.sin(t*2.1)))*ss(7.8,8.8,tf)*(1-ss(15.5,17.5,tf)); add(gur,0,.03,-.3)
echo(ping(784,.9),M(9.0),.045,.2)
# fracture and spray
u=np.arange(int(1.4*SR))/SR; add(np.sin(2*np.pi*(38*u+30*(1-np.exp(-u*14))/14))*np.exp(-u*4),M(12.5),.55); add(filt(rs.standard_normal(len(u)),700,6000)*np.exp(-u*26),M(12.5),.30)
h=noise(1500,7500); h2=noise(400,1500); lev=ss(12.5,13.1,tf)*(1-.72*ss(15.4,17.2,tf))*(1-.25*ss(24,25,tf))*(1-ss(31.6,33,tf)); add(h*lev,0,.15,.1); add(h2*lev,0,.12,-.1)
# pressure wave, arrivals at A then B, section flagged
add(np.sin(2*np.pi*(34*u+50*(1-np.exp(-u*9))/9))*np.exp(-u*2.6),M(17.4),.55); hA,hB=M(17.4+14/6.6),M(17.4+20/6.6)
echo(ping(988,1.1),hA,.085,-.6); echo(ping(1319,1.1),hB,.085,.6)
for m in (62,69,74): echo(ping(hz(m),1.5),M(20.95),.040,.3)
# clamps, listening pulses, lock
for c,p in ((M(25.0),-.5),(M(25.5),.5)): v=np.arange(int(.3*SR))/SR; add((np.sin(2*np.pi*170*v)+.6*np.sin(2*np.pi*1130*v)*np.exp(-v*30)+.4*rs.standard_normal(len(v))*np.exp(-v*90))*np.exp(-v*22),c,.24,p)
for i,b in enumerate(np.arange(M(26.3),M(29.2),.24)): add(ping(520+168*i*.24/(M(29.2)-M(26.3)),.12),b,.05,-.4 if i%2 else .4)
echo(ping(1568,.5,.3),M(29.3),.09); add(ping(1568,.5,.3),M(29.3)+.15,.07); add(np.sin(2*np.pi*55*u)*np.exp(-u*5),M(29.3),.35)
sweep(31.2,32.8,34.6,120,1500,.26)
for i,m in enumerate((74,78,81,86)): echo(ping(hz(m),1.7),M(36.65)+i*.11,.050,.4*(-1)**i)
sweep(36.4,37.0,38.6,2500,9000,.03)
# simple hall
def verb(x):
    n=int(2.4*SR); ir=filt(rs.standard_normal(n),200,5000)*np.exp(-np.arange(n)/SR*2.6); ir/=np.sqrt((ir**2).sum()); m=N+n; return np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(ir,m),m)[:N]
Lw,Rw=L+.28*verb(L),R+.28*verb(R); fade=ss(0,.6,tf)*(1-ss(38.6,40,tf)); Lw*=fade; Rw*=fade
def save(p,l,r):
    k=.89/max(np.abs(l).max(),np.abs(r).max()); a=(np.stack([l,r],1)*k*32767).astype('<i2'); f=wave.open(p,'wb'); f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(a.tobytes()); f.close()
save(f'build/score{TAG}.wav',Lw,Rw)
import struct
def wav(p):
    b=open(p,'rb').read(); i=12
    while i<len(b):
        k,n=b[i:i+4],struct.unpack('<I',b[i+4:i+8])[0]
        if k==b'fmt ': fm,ch,sr,_,_,bits=struct.unpack('<HHIIHH',b[i+8:i+24])
        if k==b'data': d=b[i+8:i+8+n]; break
        i+=8+n+(n&1)
    return sr,np.frombuffer(d,'<f4').astype(float) if bits==32 else np.frombuffer(d,'<i2')/32768
V=np.zeros(N)
# Script v2: 7 lines, start times in film time (M() maps them into the 60 s cut).
for i,at in enumerate([0.90,7.92,12.84,18.05,24.71,29.92,35.00]):
    sr,x=wav(f'build/v{i}.wav'); y=np.interp(np.arange(int(len(x)*SR/sr))/SR,np.arange(len(x))/sr,x); y=filt(y,75,11000); y*=.11/np.sqrt((y[np.abs(y)>.02]**2).mean()); at=M(at); j=int(at*SR); n=min(len(y),N-j); V[j:j+n]+=y[:n]; print(i,round(at,2),'->',round(at+len(y)/SR,2))
e=filt((np.abs(V)>.01).astype(float),0,3); duck=1-.50*np.clip(e*1.4,0,1); g=.62/max(np.abs(Lw).max(),np.abs(Rw).max()); save(f'build/mix{TAG}.wav',Lw*g*duck+V+.03*verb(V),Rw*g*duck+V+.03*verb(V))
