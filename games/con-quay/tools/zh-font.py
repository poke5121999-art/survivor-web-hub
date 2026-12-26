# python tools/zh-font.py <NotoSansSC[wght].ttf> : the two small Chinese fonts, only with the characters found in js/data/lang/zh/*.js. Run again whenever a Chinese text changes.
import glob,io,os,sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); src=sys.argv[1]
def chars(files): return {c for f in files for c in io.open(f,encoding='utf-8').read() if ord(c)>0x2000}
Z=os.path.join(G,'js/data/lang/zh/'); every=chars(glob.glob(Z+'*.js'))|set('简体中文，。！？：；、（）“”‘’……——·《》'); title=chars([Z+'words.js',Z+'tables.js',Z+'ui.js'])|set('简体中文，。！？：；、（）“”……')
def make(name,axis,text,family):
    f=TTFont(src); miss=[c for c in text if ord(c) not in f.getBestCmap() and ord(c)>0x3000]
    o=subset.Options(); o.flavor='woff2'; o.layout_features=['kern','palt','vert','locl']; o.name_IDs=[0,1,2,3,4,5,6,13,14]; o.hinting=False; o.notdef_outline=True
    s=subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in text]); s.subset(f)
    f.save(src+'.tmp'); f=instancer.instantiateVariableFont(TTFont(src+'.tmp'),{'wght':axis}); os.remove(src+'.tmp')
    for n in f['name'].names:
        if n.nameID in (1,4,6): n.string=family if n.nameID!=6 else family.replace(' ','')
    f.flavor='woff2'; p=os.path.join(G,'fonts',name); f.save(p); print(name,len(text),'characters',os.path.getsize(p),'bytes','not in the font: '+''.join(miss) if miss else '')
make('cq-han-text.woff2',(500,800),every,'CQ Han'); make('cq-han-title.woff2',900,title,'CQ Han Title')
