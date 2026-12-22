from room import *
S=build('dark');setup(S,1000,1500,20);S.view_settings.exposure=.9
light('SPOT',(1.5,.5,1.9),40,(1,.12,.06),.05,target=(2.1,.12,.85),spot=rad(40));light('AREA',(1.6,-.7,1.3),4,(.4,.6,1),.5,target=(2.1,.12,.85))
cam(S,(1.45,.2,1.12),(2.1,.12,.93),46);shot(S,'h_phone')
