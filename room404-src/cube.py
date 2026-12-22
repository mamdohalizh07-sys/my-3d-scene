from room import *
mode=sys.argv[1];sz=int(sys.argv[2]);opened=len(sys.argv)>4;S=build(mode,safe_open=opened);setup(S,sz,sz,14);S.view_settings.exposure=.6
for f in sys.argv[3]:
    face(S,f);shot(S,f"{'open' if opened else mode}_{f}");print('T',f,flush=True)
