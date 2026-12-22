from room import *
q=float(sys.argv[1])
for v in sys.argv[2:]:
    S=hall(v);setup(S,int(1000*q),int(1900*q),20);S.view_settings.exposure=.6
    cam(S,(0,-6.2,1.35),(0,0,1.22),50);shot(S,('p_' if q<1 else '')+'h_'+v)
