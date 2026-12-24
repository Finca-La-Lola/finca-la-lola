// The public website renderer. Pages are built from blocks stored in D1.
// mode 'draft' shows draft_json (dashboard preview); 'live' shows live_json (the real site).
import { COUNT_JS } from './visits.js';
import { offSite } from './events.js';
import { testimonialsFor, testimonialsHtml } from './testimonials.js';
import { esc, FONTS } from './lib.js';
import { mapBlock, MAP_CSS } from './finca-map.js';
import { pickBest, allMedia, QUICK_UPLOAD_JS } from './photos.js';
import { MORE_CSS, FILM_JS, VIDEO_JS, GALLERY_JS, WORDS_JS, vimeoId, src, call, plain, video, gallery, words } from './site-more.js';

const MORE = { call, plain, video, gallery, words };
// Pages we send to people ourselves: no menu, and search engines are asked to leave them out.
const UNLISTED = ['for-retreat-leaders'];

const R = '#A73E46', Y = '#F0A33A', LY = '#F1DDA9', CR = '#FBF8EF', INK = '#191919', GREY = '#4a4a42';

export const SITE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:${CR};color:${INK};font-family:Figtree,sans-serif}
a{color:${R}}
.wrap{max-width:1200px;margin:0 auto;padding:88px 40px}
.serif{font-family:'Cinzel Decorative',serif;font-weight:400}
.eye{font-size:14px;letter-spacing:2px;text-transform:uppercase;color:${R};font-weight:600;margin:0}
.btn{display:inline-block;background:${R};color:${CR};text-decoration:none;font-weight:600;padding:14px 24px;border-radius:999px}
.btn2{display:inline-block;border:1.5px solid ${CR};color:${CR};text-decoration:none;font-weight:600;padding:13px 24px;border-radius:999px}
.band1{height:8px;background:${Y}}.band2{height:22px;background:${R}}
header.site{background:${CR};padding:18px 40px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #ece5cf}
header.site nav{display:flex;flex-wrap:wrap;gap:28px;font-size:16px}
header.site nav a{color:${INK};text-decoration:none}
.logo{display:flex;align-items:center;gap:12px;text-decoration:none}
.logo span{font-family:'Cinzel Decorative',serif;font-size:28px;color:${R};letter-spacing:.5px;line-height:1.1;padding:10px 0}
.logo img{width:64px;height:64px;display:block}
.photo{position:relative;background:#e6dcc0;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:${GREY};font-size:14px;text-align:center;border-radius:6px;overflow:hidden}
.photo.has-img .ph-label{display:none}
.hero{position:relative;min-height:640px;display:flex;align-items:flex-end}
.hero .photo{position:absolute;inset:0;border-radius:0;align-items:flex-start;padding-top:32px;background-color:#d8cfb4}
.hero .over{position:relative;width:100%;padding:160px max(40px, calc(50% - 560px)) 72px;background:linear-gradient(to top,rgba(25,25,25,.78),rgba(25,25,25,.4) 60%,rgba(25,25,25,0));color:${CR}}
.hero h1{font-size:60px;line-height:1.05;margin:0;max-width:820px}
.hero p{font-size:20px;line-height:1.5;margin:16px 0 28px;max-width:640px}
.doors{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:32px}
.doors h3{font-size:28px;margin:14px 0 8px;color:${R}}
.doors p{margin:0;font-size:17px;line-height:1.55}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px}
.card{background:#FFFCF5;border:1px solid #ece5cf;border-radius:8px;padding:22px;display:flex;flex-direction:column;gap:8px;text-decoration:none;color:${INK}}
.card small{color:${R};font-weight:600;font-size:14px}.card b{font-size:20px}.card span{color:${GREY};font-size:15px;line-height:1.5}
.split{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:56px;align-items:center}
.rows{white-space:pre-line;font-size:17px;line-height:2}
.figs{background:${R};color:${CR};padding:72px 40px}
.figs .g{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));text-align:center}
.figs .g>div{padding:0 16px}.figs .g>div+div{border-left:2px solid ${Y}}
.figs .n{font-family:'Cinzel Decorative',serif;font-size:44px}
.tms{max-width:1200px;margin:0 auto;padding:88px 40px}.tms h2.serif.big{text-align:center;margin:0 0 40px}.tmg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:24px}
.tmq{margin:0;background:#F5EEDB;border-radius:16px;padding:28px;display:flex;flex-direction:column;gap:16px}.tmq blockquote{margin:0;font-size:18px;line-height:1.6}.tmq blockquote p{margin:0 0 12px}.tmq blockquote p:last-child{margin:0}.tmq figcaption{margin-top:auto;font-size:15px;display:flex;flex-direction:column;gap:2px;color:#4a4a42}.tmq figcaption b{color:#191919}.tph{width:72px;height:72px;border-radius:50%;background:#e6dcc0 center/cover}
.tms.one{max-width:900px}.one .tmq{background:none;padding:0;text-align:center;align-items:center}.one .tmq blockquote{font-family:'Cinzel Decorative',serif;font-size:30px;line-height:1.35}@media(max-width:700px){.tms{padding:56px 20px}.one .tmq blockquote{font-size:23px}}
.quote{max-width:900px;margin:0 auto;padding:96px 40px;text-align:center}
.quote p{font-family:'Cinzel Decorative',serif;font-size:30px;line-height:1.35;margin:0}
.cta{background:${Y}}
.cta .split{max-width:1200px;margin:0 auto;gap:0;align-items:stretch}
.cta .txt{padding:80px 40px;display:flex;flex-direction:column;gap:16px;justify-content:center}
.cta .photo{min-height:420px;border-radius:0}
footer.site{background:${R};color:${CR}}
footer.site .cols{max-width:1200px;margin:0 auto;padding:64px 40px 40px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:32px;font-size:15px;line-height:1.55}
footer.site .fcol{display:flex;flex-direction:column;gap:9px}
footer.site b{color:${LY};font-size:13px;letter-spacing:2px;text-transform:uppercase}
footer.site a{color:${CR};text-decoration:none}footer.site a:hover{text-decoration:underline}
footer.site .fbtn{align-self:flex-start;background:${Y};color:${INK};font-weight:700;padding:11px 20px;border-radius:999px;margin-top:6px}
footer.site .fbase{max-width:1200px;margin:0 auto;padding:18px 40px 28px;border-top:1px solid rgba(251,248,239,.25);display:flex;flex-wrap:wrap;gap:22px;font-size:13px;color:${LY}}
footer.site .fbase a{color:${LY}}
h2.big{font-size:42px;margin:0}
[data-missing]{background:rgba(240,163,58,.35)}
.vals{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:36px 32px}
.val h3{font-size:28px;margin:16px 0 6px;color:${R}}.val p{margin:0;font-size:17px;line-height:1.55}
.booking{background:#FFFCF5;border:1px solid #ece5cf;border-radius:12px;padding:20px;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end}
.booking label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;flex:1 1 170px}
.booking input{font:inherit;font-weight:400;padding:12px;border:1px solid #d9d0b4;border-radius:8px}
.bnote{flex-basis:100%;font-size:13px;color:${GREY}}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}
.tile{text-decoration:none;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;border:1px solid #ece5cf}
.tile .tt{padding:22px 24px 26px;display:flex;flex-direction:column;gap:8px}
.tile small{font-size:13px;letter-spacing:2px;text-transform:uppercase;font-weight:600}.tile b{font-size:28px}.tile span{font-size:16px;line-height:1.5}.tile em{font-style:normal;font-weight:700;margin-top:6px}
.factline{font-size:20px;font-weight:700;color:${R};margin:0}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px}
.room{border:1px solid #ece5cf;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;background:${CR}}
.room .rt{padding:18px 20px 22px;display:flex;flex-direction:column;gap:6px}.room b{font-size:20px}.room small{color:${GREY};font-size:14px}.room span{font-size:15px;line-height:1.5}
.room strong{font-size:19px;color:${R};margin-top:6px}.room strong i{font-style:normal;font-weight:400;font-size:14px;color:${GREY}}
.pills{display:flex;flex-wrap:wrap;gap:10px}.pills span{background:${LY};border-radius:999px;padding:8px 16px;font-size:16px}
.flist{border-top:1px solid #e4dcc6}.frow{display:grid;grid-template-columns:240px minmax(0,1fr);gap:20px;padding:16px 0;border-bottom:1px solid #e4dcc6;font-size:17px}.frow span{color:${GREY}}
.friends{background:${LY};color:${INK}}
.fform{position:relative;display:flex;flex-direction:column;gap:16px;background:#FFFCF5;color:${INK};border-radius:18px;padding:36px 36px 52px;box-shadow:0 18px 40px rgba(122,42,49,.16);overflow:hidden}
.fform .ftitle{font-size:30px;line-height:1.1;color:${R};padding-right:90px}.fform .fsub{font-size:15px;color:${GREY};margin-top:-8px}
.fbadge{position:absolute;top:22px;right:22px;width:84px;height:84px;border-radius:50%;background:${R};color:${CR};display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px;font-weight:600;line-height:1.1;transform:rotate(-8deg)}
.fbadge b{font-family:'Cinzel Decorative',serif;font-size:28px;font-weight:400}
.frow2{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}
.fform label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600}
.fform input[name=name],.fform input[type=email]{font:inherit;font-size:16px;font-weight:400;padding:14px 16px;border:1.5px solid #e2d8bb;border-radius:12px;background:${CR}}
.fform input[name=name]:focus,.fform input[type=email]:focus{outline:none;border-color:${R};background:#FFFCF5}
.fsend{border:0;font:inherit;font-weight:700;font-size:17px;cursor:pointer;width:100%;padding:16px 24px}
.fz{position:absolute;left:0;right:0;bottom:0}.fz i{display:block;height:6px;background:${Y}}.fz i+i{height:14px;background:${R}}
.fform .consent{flex-direction:row;align-items:flex-start;gap:10px;font-weight:400;font-size:14px;line-height:1.45}
.fform .consent input{width:20px;height:20px;margin-top:1px;flex:none;accent-color:${R}}
.fmsg{margin:0;font-size:15px}
.spaces{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:24px}
.space{background:#FFFCF5;border:1px solid #ece5cf;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
.space .st{padding:18px 20px 22px;display:flex;flex-direction:column;gap:6px}.space b{font-size:26px;color:${R}}.space i{font-style:normal;font-weight:600;font-size:16px}.space small{color:${GREY};font-size:14px}.space span{font-size:15px;line-height:1.55}
.pastlist{border-top:1px solid #e4dcc6}.prow{display:grid;grid-template-columns:200px minmax(0,1fr) 220px;gap:16px;padding:16px 0;border-bottom:1px solid #e4dcc6;align-items:baseline}.prow small{color:${R};font-weight:600;font-size:14px}.prow b{font-size:19px}.prow span{color:${GREY}}
.pq{margin:12px 0 0;padding:0 0 0 0;font-family:'Cinzel Decorative',serif;font-size:24px;line-height:1.4}.pq cite{display:block;font-family:Figtree,sans-serif;font-style:normal;font-size:14px;color:${GREY};margin-top:8px}
.opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
.opt{background:#FFFCF5;border:1px solid #ece5cf;border-radius:10px;padding:26px;display:flex;flex-direction:column;gap:10px;border-top:6px solid ${Y}}
.opt2{border-top-color:${R}}.opt3{background:${LY};border-top-color:#7a2a31}
.opt b{font-size:26px}.opt span{font-size:16px;line-height:1.55;color:${GREY}}.opt strong{color:${R};font-size:17px;margin-top:auto}
ol.steps{margin:0;padding-left:22px;font-size:17px;line-height:1.6;display:flex;flex-direction:column;gap:10px}ol.steps li::marker{color:${R};font-weight:700}
.fspaces{display:flex;flex-direction:column;gap:28px}
.fspace{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));background:#FFFCF5;border:1px solid #ece5cf;border-radius:12px;overflow:hidden}
.fspace .photo{min-height:340px;border-radius:0}
.fspace:nth-child(even) .photo{order:2}
.fspace .ft{padding:36px 40px;display:flex;flex-direction:column;gap:12px;justify-content:center}
.fspace b{font-size:34px;color:${R};line-height:1.1}.fspace i{font-style:normal;font-weight:600;font-size:18px}.fspace span{font-size:17px;line-height:1.6}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.chips .chip{background:${LY};border-radius:999px;padding:6px 14px;font-size:14px;font-weight:600}
.rtable{border:1px solid #ece5cf;border-radius:12px;overflow:hidden;background:${CR}}
.rhead,.rrow{display:grid;grid-template-columns:minmax(0,1fr) 64px 72px 80px;gap:12px;padding:14px 20px;align-items:center}
.rhead{background:${R};color:${CR};font-size:13px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
.rrow{border-top:1px solid #ece5cf;font-size:16px}.rrow small{display:block;color:${GREY};font-size:13px}.rrow span:nth-child(3){color:${R};font-weight:700}
.room .wk{font-size:14px;color:${GREY};margin-top:-2px}
.bigfigs{display:flex;gap:36px;margin-top:6px}.bigfigs b{display:block;font-size:52px;color:${R};line-height:1}.bigfigs span{font-size:14px;color:${GREY}}
.points{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}
.points.four{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}
.pt{background:#FFFCF5;border-radius:10px;padding:24px;border-left:0;border-top:5px solid ${Y};display:flex;flex-direction:column;gap:8px;border:1px solid #ece5cf;border-top:5px solid ${Y}}
.pt:nth-child(3n+2){border-top-color:${R}}.pt:nth-child(3n){border-top-color:#7a2a31}
.pt b{font-size:24px}.pt span{font-size:16px;line-height:1.55;color:${GREY}}
.acts{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px}
.act{font:inherit;text-align:left;padding:0;border:1px solid #ece5cf;border-radius:12px;overflow:hidden;background:#FFFCF5;cursor:pointer;display:flex;flex-direction:column;color:${INK};transition:transform .15s, box-shadow .15s}
.act:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(25,25,25,.12)}
.act .photo{display:flex}
.act .at{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px}.act b{font-size:22px;color:${R}}.act .at>span{font-size:15px;line-height:1.5;color:${GREY}}.act em{font-style:normal;font-weight:700;font-size:14px;margin-top:4px}
.actdlg{border:0;border-radius:16px;padding:0;width:min(940px,94vw);max-height:90vh;overflow:auto}
.actdlg[open]{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
.actdlg::backdrop{background:rgba(25,25,25,.55)}
.dgal{display:flex;flex-direction:column;background:#e6dcc0}.dmain{flex:1;min-height:340px;border-radius:0}
.dthumbs{display:flex;gap:6px;padding:8px;background:#FFFCF5}.dthumbs button{width:64px;height:48px;border:0;border-radius:6px;background:center/cover;cursor:pointer}
.dtxt{position:relative;padding:32px 32px 28px;display:flex;flex-direction:column;gap:12px}
.dtxt>b{font-size:32px;color:${R};line-height:1.1;padding-right:30px}.dtxt i{font-style:normal;font-weight:600}.dtxt p{margin:0;font-size:16px;line-height:1.6}
.dclose{position:absolute;top:12px;right:12px;width:38px;height:38px;border-radius:50%;border:0;background:${LY};font-size:22px;cursor:pointer}
.dprice{background:${LY};border-radius:10px;padding:12px 16px;display:flex;flex-direction:column}.dprice small{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${GREY}}.dprice strong{font-size:20px;color:${R}}
.dtxt dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0;font-size:15px}.dtxt dt{font-weight:700}.dtxt dd{margin:0;color:${GREY}}
.dtxt .btn{align-self:flex-start;margin-top:6px}
.hls{display:flex;flex-direction:column;gap:10px;border-top:1px solid #ece5cf;padding-top:12px}.hl b{font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:${R}}.hl ul{margin:4px 0 0;padding-left:18px;font-size:15px;line-height:1.5}.hl li{margin:2px 0}
.pillars{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px}
.pillar{display:flex;flex-direction:column;gap:12px}
.pillar .photo{aspect-ratio:3/4;border-radius:12px;align-items:flex-end;justify-content:flex-start}
.pillar .photo::before{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(25,25,25,.65),rgba(25,25,25,0) 55%);pointer-events:none}
.pillar .ph-label{position:absolute;top:16px;left:16px;right:16px;text-align:left}
.pillar .pw{position:relative;z-index:1;color:${CR};font-size:54px;line-height:1;padding:0 20px 18px}
.pillar>p{margin:0;font-size:16px;line-height:1.55}
.afilter{display:flex;flex-wrap:wrap;gap:8px}.afilter button{font:inherit;font-size:15px;border:1px solid #d9d0b4;background:#FFFCF5;border-radius:999px;padding:8px 16px;cursor:pointer}.afilter button.on{background:${R};color:${CR};border-color:${R}}
.series{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px}
.sev{background:${CR};border:1px solid #ece5cf;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.sev .photo{position:relative}.snum{position:absolute;left:14px;bottom:10px;font-size:44px;color:${CR};text-shadow:0 2px 10px rgba(0,0,0,.35)}
.sev .st{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px}.sev small{color:${R};font-weight:600;font-size:13px}.sev b{font-size:22px}.sev .st>span{font-size:14px;line-height:1.5;color:${GREY}}.sev em{font-style:normal;font-weight:700;font-size:13px}.sev .smore{color:${R};font-weight:700;font-size:14px;text-decoration:none;margin-top:4px}
.series.car{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:calc((100% - 36px) / 3);overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;scroll-behavior:smooth}
.series.car::-webkit-scrollbar{display:none}.series.car>*{scroll-snap-align:start}.series.car .sev.finale{grid-column:auto}
.carnav{display:flex;gap:10px;justify-content:flex-end;margin-top:-12px}.carnav button{width:46px;height:46px;border-radius:50%;border:1.5px solid ${R};background:transparent;color:${R};font-size:26px;line-height:1;cursor:pointer}.carnav button:hover{background:${R};color:${CR}}
@media (max-width:900px){.series.car{grid-auto-columns:calc((100% - 18px) / 2)}}@media (max-width:600px){.series.car{grid-auto-columns:82%}}
.evcta{background:${R};color:${CR}}.evcta .eye{color:${LY}}.evcta .points .pt{background:rgba(251,248,239,.08);border-color:rgba(251,248,239,.25);color:${CR}}.evcta .points .pt span{color:#F5EEDB}
.evdlg{border:0;border-radius:16px;padding:0;width:min(680px,94vw);max-height:92vh;overflow:auto}.evdlg::backdrop{background:rgba(25,25,25,.6)}.evdlg form{box-shadow:none;border:0}
.sev.finale{grid-column:1/-1;background:${R};color:${CR};border-color:${R}}.sev.finale .st{padding:30px 34px;gap:8px}.sev.finale small{color:${LY}}.sev.finale .st>span{color:${CR};font-size:16px}.sev.finale b{font-size:36px}.sev.finale .btn{margin-top:0!important;background:${Y};color:${INK}}
.cal{display:flex;flex-direction:column;gap:26px}.cmonth h3{font-size:26px;margin:0 0 6px;color:${R}}
.crow{display:grid;grid-template-columns:200px minmax(0,1fr) 150px;gap:18px;align-items:baseline;padding:16px 0;border-bottom:1px solid #e4dcc6;text-decoration:none;color:${INK}}
.crow small{color:${R};font-weight:600;font-size:14px}.crow b{font-size:19px;display:block}.crow i{font-style:normal;color:${GREY};font-size:15px}.crow em{font-style:normal;justify-self:end;font-size:12px;font-weight:700;background:${LY};border-radius:999px;padding:4px 12px}
.team{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:28px}.tm{display:flex;flex-direction:column;gap:6px;text-align:center}.tm b{font-size:24px;color:${R};margin-top:8px}.tm span{font-size:15px;color:${GREY}}
.faqs details{border-bottom:1px solid #e4dcc6;padding:16px 0}.faqs summary{font-size:18px;font-weight:600;cursor:pointer}.faqs p{margin:10px 0 0;font-size:16px;line-height:1.6;color:${GREY}}
.cform select{font-weight:400!important}
.evdlg select{font-weight:400!important}.evdlg button[type=submit]{border:0;cursor:pointer;font:inherit;font-weight:700}.cform input:not([type=checkbox]),.cform select,.cform textarea,.evdlg input:not([type=checkbox]),.evdlg select,.evdlg textarea{font:inherit;font-size:16px;padding:14px 16px;border:1.5px solid #e2d8bb;border-radius:12px;background:${CR}}
.calc .hint{display:block;font-weight:400;color:${GREY};font-size:13px;margin-top:-2px}
.calc input[type=number]{font:inherit;font-size:16px;font-weight:400;padding:12px 14px;border:1.5px solid #e2d8bb;border-radius:12px;background:${CR}}
.calcout .crows{display:flex;flex-direction:column;border-top:1px solid rgba(251,248,239,.3)}
.findus .crow2 b{font-size:17px;font-weight:700;font-family:Figtree,sans-serif}
.crow2{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(251,248,239,.3);font-size:16px}.crow2 small{display:block;font-size:13px;color:${LY}}
.ctotal{font-size:20px;margin-top:6px}.ctotal b{font-family:'Cinzel Decorative',serif;font-size:40px;font-weight:400;margin-left:6px}
.cpp{font-size:15px;color:${LY}}.cdisc{margin:8px 0 0;font-size:13px;color:${LY}}
.findus{background:${R};color:${CR};border-radius:18px;padding:32px;display:flex;flex-direction:column;gap:10px;font-size:17px;line-height:1.6}.findus b{font-size:30px}.findus a{color:${CR}}
.mapbtn{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in;border-radius:14px;overflow:hidden;box-shadow:0 14px 34px rgba(122,42,49,.14)}
.mapbtn img,.mapdlg img{display:block;width:100%;height:auto}
.mapdlg{border:0;border-radius:14px;padding:0;width:min(1500px,96vw);max-height:96vh;overflow:auto}
.mapdlg::backdrop{background:rgba(25,25,25,.7)}
.mapdlg .dclose{position:absolute;top:12px;right:12px}
@media (max-width:700px){.hero h1{font-size:40px}.hero{min-height:560px!important}.hero.sm{min-height:380px!important}.hero .over{padding-top:110px;padding-bottom:40px}.hero.sm .eye{font-size:12px;letter-spacing:1.5px}h2.big{font-size:32px}.wrap{padding:56px 22px}header.site{padding:14px 20px}.figs .g>div+div{border-left:0;margin-top:24px}}
${MORE_CSS}`;

const EDIT_CSS = `
[data-field]{cursor:text;border-radius:3px}
[data-field]:hover{outline:2px dashed ${Y};outline-offset:4px}
[data-field]:focus{outline:2px solid ${Y};outline-offset:4px}
[data-photo]{cursor:pointer}
[data-photo]::after{content:'Change photo';position:absolute;top:14px;right:14px;background:${INK};color:${CR};font:600 13px Figtree,sans-serif;padding:7px 12px;border-radius:999px;opacity:0;transition:opacity .15s}
[data-photo]:hover::after{opacity:1}
#ebar{position:fixed;top:18px;right:18px;z-index:70;display:flex;align-items:center;gap:8px;background:#3B4E3E;color:#F1EFDC;font:600 14px Figtree,sans-serif;padding:7px;border-radius:999px;box-shadow:0 10px 30px rgba(25,25,25,.28)}
#ebar a,#ebar button,#ebar select{font:inherit;color:#F1EFDC;text-decoration:none;background:none;border:0;cursor:pointer}
#ebar select{background:rgba(241,239,220,.14);border-radius:999px;padding:8px 10px;width:150px}
#ebar select option{color:#191919}
#ebar .eblang{display:flex;background:rgba(241,239,220,.14);border-radius:999px;padding:3px}
#ebar .eblang a{padding:4px 10px;border-radius:999px}#ebar .eblang a.on{background:#F1EFDC;color:#3B4E3E}
#ebar #epub{background:#F0A33A;color:#191919;border-radius:999px;padding:9px 16px;font-weight:700}
#ebar #epub[disabled],#ebar #epuball[disabled]{opacity:.5;cursor:default}
#ebar #epuball{border:1.5px solid rgba(241,239,220,.6);border-radius:999px;padding:7px 12px;font-size:13px}
#toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#3B4E3E;color:#F1EFDC;font:600 14px Figtree,sans-serif;padding:10px 16px;border-radius:999px;opacity:0;transition:opacity .2s;z-index:50}
#picker{position:fixed;inset:0;background:rgba(25,25,25,.45);display:none;align-items:center;justify-content:center;z-index:60}
#picker .box{background:#fff;border-radius:14px;padding:20px;width:min(760px,92vw);max-height:80vh;overflow:auto;font-family:Figtree,sans-serif}
#picker .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:12px}
#picker button.img{border:2px solid transparent;border-radius:8px;padding:0;cursor:pointer;aspect-ratio:4/3;background-size:cover;background-position:center}
#picker button.img:hover{border-color:#3B4E3E}
#picker button.img.match{box-shadow:0 0 0 3px #3B4E3E inset}
.pup{background:#3B4E3E;color:#F1EFDC;font:600 14px Figtree,sans-serif;border-radius:8px;padding:11px 16px;cursor:pointer;white-space:nowrap}
.autotag{position:absolute;left:12px;bottom:12px;background:rgba(240,163,58,.95);color:#191919;font:600 12px Figtree,sans-serif;padding:5px 10px;border-radius:999px;z-index:2;max-width:80%}
`;

function editScript() {
  return `<script>
(function(){
  var toast=document.getElementById('toast');
  function say(t){toast.textContent=t;toast.style.opacity=1;clearTimeout(say.t);say.t=setTimeout(function(){toast.style.opacity=0},1600);}
  function save(block, body){return fetch('/api/admin/blocks/'+block,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw new Error();say('Saved to draft');count();}).catch(function(){say('Could not save, try again');});}
  document.querySelectorAll('[data-field]').forEach(function(el){
    el.setAttribute('contenteditable','true');
    el.dataset.orig=el.innerText;
    el.addEventListener('keydown',function(e){if(e.key==='Enter'&&!el.dataset.multi){e.preventDefault();el.blur();}});
    el.addEventListener('blur',function(){var v=el.innerText.trim();if(v===el.dataset.orig)return;el.dataset.orig=v;el.removeAttribute('data-missing');save(el.dataset.block,{field:el.dataset.field,value:v});});
    el.addEventListener('click',function(e){if(el.closest('a'))e.preventDefault();});
  });
  var slug=document.body.dataset.slug,lang=document.body.dataset.lang;
  function go(s,l){location.href='/preview/'+s+'?edit=1&lang='+(l||lang);}
  function slugOf(href){try{var u=new URL(href,location.href);if(u.origin!==location.origin)return null;var p=u.pathname.replace(/^[/]+|[/]+$/g,'');if(p.indexOf('preview/')===0)p=p.slice(8);return p||'home';}catch(e){return null;}}
  document.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(e){if(a.closest('#ebar')||a.target==='_top')return;e.preventDefault();if(e.target.closest('[data-field]'))return;var s=slugOf(a.getAttribute('href')||'');if(s)go(s);else say('Links to other sites only work on the live site');});});
  try{parent.postMessage({fll:'page',slug:slug,lang:lang},'*');}catch(e){}
  var pub=document.getElementById('epub');
  function show(n){pub.textContent=n?'Publish · '+n:'All live';pub.title=n?(n+(n===1?' section changed':' sections changed')+' since this page was last published'):'Nothing waiting to publish on this page';pub.disabled=!n;}
  var pall=document.getElementById('epuball');
  function showAll(p){pall.textContent=p?'All pages · '+p:'All live';pall.disabled=!p;}
  function count(){fetch('/api/admin/pending?page='+slug).then(function(r){return r.json();}).then(function(j){show(j.n);});fetch('/api/admin/pending-all').then(function(r){return r.json();}).then(function(j){showAll(j.pages);});}
  showAll(Number(pall.dataset.p)||0);
  pall.addEventListener('click',function(){if(!confirm('Publish the drafts on every page? What you see in Edit mode replaces what visitors see on all of them.'))return;pall.disabled=true;fetch('/api/admin/publish-all',{method:'POST'}).then(function(r){if(!r.ok)throw new Error();return r.json();}).then(function(j){say('Published '+j.pages+(j.pages===1?' page':' pages'));count();}).catch(function(){say('Could not publish, try again');pall.disabled=false;});});
  show(Number(pub.dataset.n)||0);
  pub.addEventListener('click',function(){if(!confirm('Publish this page? What you see here replaces what visitors see once the site is live.'))return;pub.disabled=true;fetch('/api/admin/publish?page='+slug,{method:'POST'}).then(function(r){if(!r.ok)throw new Error();say('Published');count();}).catch(function(){say('Could not publish, try again');pub.disabled=false;});});
  document.getElementById('epage').addEventListener('change',function(e){go(e.target.value);});
  var picker=document.getElementById('picker'),grid=picker.querySelector('.grid'),target=null;
  picker.addEventListener('click',function(e){if(e.target===picker||e.target.dataset.close)picker.style.display='none';});
  document.querySelectorAll('[data-photo]').forEach(function(el){
    el.addEventListener('click',function(e){
      if(e.target.closest('[data-field]'))return;
      e.preventDefault();e.stopPropagation();
      target=el;grid.innerHTML='Loading photos...';picker.style.display='flex';
      fetch('/api/admin/media').then(function(r){return r.json();}).then(function(d){
        if(!d.items.length){grid.innerHTML='<p>No photos yet. Add some in the Photo library first.</p>';return;}
        grid.innerHTML='';
        var want=(el.dataset.tags||'').toLowerCase().split(',').map(function(x){return x.trim();}).filter(Boolean);
        function score(m){var t=(m.tags||'').toLowerCase().split(',').map(function(x){return x.trim();});var s=0;want.forEach(function(w){if(t.indexOf(w)>=0)s+=10;});return s+(m.is_fav?5:0);}
        var items=d.items.slice().sort(function(a,b){return score(b)-score(a);});
        var srch=document.getElementById('psearch');srch.value='';
        srch.oninput=function(){var w=srch.value.toLowerCase();[].forEach.call(grid.children,function(b){b.style.display=(!w||b.dataset.s.indexOf(w)>=0)?'':'none';});};
        items.forEach(function(m){var b=document.createElement('button');b.className='img';b.title=m.caption_en||m.r2_key;b.dataset.s=((m.caption_en||'')+' '+(m.tags||'')+' '+m.r2_key).toLowerCase();if(score(m)>=10)b.classList.add('match');b.style.backgroundImage='url(/media/'+encodeURI(m.r2_key)+')';
          b.onclick=function(){choose(m.r2_key);};
          grid.appendChild(b);});
      });
    });
  });
  function choose(key){var m={r2_key:key};picker.style.display='none';target.style.backgroundImage='url(/media/'+encodeURI(m.r2_key)+')';target.classList.add('has-img');
            if(target.dataset.rec){var p=target.dataset.rec.split(':');fetch('/api/admin/recphoto',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({table:p[0],id:Number(p[1]),key:m.r2_key})}).then(function(r){if(!r.ok)throw new Error();say('Photo saved. It shows on the website straight away');}).catch(function(){say('Could not save, try again');});}
            else save(target.dataset.block,{field:target.dataset.photo,value:m.r2_key,raw:true}).then(function(){if(target.closest('.gal'))location.reload();});}
  document.querySelectorAll('[data-clear]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();var p=b.dataset.clear.split(':');save(p[0],{field:p[1],value:''}).then(function(){location.reload();});});});
  var pfile=document.getElementById('pfile'),pmsg=document.getElementById('pupmsg');
  pfile.addEventListener('change',function(){var files=[].slice.call(pfile.files);pfile.value='';if(!files.length||!target)return;
    var folder={rooms:'rooms',spaces:'spaces'}[(target.dataset.rec||'').split(':')[0]]||'other',got=[],chain=Promise.resolve();
    files.forEach(function(f,i){chain=chain.then(function(){pmsg.textContent='Uploading '+(i+1)+' of '+files.length+'…';return window.fllUpload(f,target.dataset.tags||'',folder).then(function(a){got.push(a);});});});
    chain.then(function(){pmsg.textContent='';if(got.length===1){choose(got[0].r2_key);return;}
      got.forEach(function(a){var b=document.createElement('button');b.className='img match';b.dataset.s='';b.style.backgroundImage='url(/media/'+encodeURI(a.r2_key)+')';b.onclick=function(){choose(a.r2_key);};grid.insertBefore(b,grid.firstChild);});
      pmsg.textContent='Uploaded. Click the one you want here.';}).catch(function(e){pmsg.textContent=e.message||'Upload failed, try again.';});});
})();
</script>`;
}

function photoBase(block, d, field, labelField, cls, extra, media, used, edit) {
  let key = d[field];
  let auto = false;
  if (!key && media) {
    // Never guess at a face: on About, a person only gets a photo Jordan has picked for them.
    const m = block.kind === 'team' ? null : pickBest(media, d[field + '_tags'], used) || (!edit && pickBest(media, d[field + '_tags']));
    if (m) { key = m.r2_key; auto = true; }
  }
  // A page never opens on an empty box: with nothing chosen or tagged, visitors get a picture of the land.
  if (!key && !edit && ['hero', 'page_hero'].includes(block.kind) && used) key = ['site/mountain-at-sunset.jpg', 'site/house.jpg', 'site/drive.jpg'].find((k) => !used.has(k)) || '';
  if (key && used) used.add(key);
  const style = key ? `background-image:url('/media/${encodeURI(key)}');` : '';
  const tagsAttr = d[field + '_tags'] ? ` data-tags="${esc(d[field + '_tags'])}"` : '';
  const hint = edit && auto ? `<span class="autotag">Suggested by tags: ${esc(d[field + '_tags'])}. Click to choose.</span>` : (edit && !key && d[field + '_tags'] ? `<span class="autotag">Wants a photo tagged: ${esc(d[field + '_tags'])}</span>` : '');
  return { has: !!key, open: `<div class="photo ${cls || ''} ${key ? 'has-img' : ''}" style="${style}${extra || ''}" data-block="${block.id}" data-photo="${field}"${tagsAttr}>${hint}`, label: edit ? `<span class="ph-label">${esc(d[labelField] || 'Photo')}</span>` : '' };
}

// Notes to ourselves in [square brackets] never reach visitors. The sentence holding one goes, and a line left with nothing in it goes too.
export function tidy(v) {
  const t = String(v ?? '');
  if (!/\[[^\]]*\]/.test(t)) return t;
  return t.split('\n').map((line) => {
    if (!/\[[^\]]*\]/.test(line)) return line;
    const notes = [], masked = line.replace(/\[[^\]]*\]/g, (m) => `[${notes.push(m) - 1}]`);
    return masked.split(/(?<=[.!?])\s+/).filter((x) => !/\[\d+\]/.test(x)).join(' ').trim() || null;
  }).filter((x) => x !== null).join('\n');
}

function makeT(block, d, lang, edit) {
  // returns an editable text element; language fields end in _en / _es, others are shared
  return (tag, field, attrs, multi) => {
    const es = lang === 'es';
    if (field === 'eyebrow') {
      // The small red label shows in both languages, whichever is selected; the selected one comes first.
      const en = d.eyebrow_en || '', sp = d.eyebrow_es || '';
      if (!edit && !en && !sp) return '';
      const span = (k, v, extra) => `<span${k === 'eyebrow_es' ? ' lang="es"' : ''}${edit ? ` data-block="${block.id}" data-field="${k}"` : ''}${extra || ''}>${esc(v)}</span>`;
      const parts = [span('eyebrow_en', en)];
      if (edit && en) parts.push(span('eyebrow_es', sp || 'Español', sp ? '' : ' data-missing="1"'));
      else if (sp && sp !== en) parts.push(span('eyebrow_es', sp));
      if (es) parts.reverse();
      return `<${tag}${attrs ? ' ' + attrs : ''}>${parts.join('<span aria-hidden="true"> · </span>')}</${tag}>`;
    }
    const isLang = d[field + '_en'] !== undefined || d[field + '_es'] !== undefined;
    let shown, isMissing = false, key = field;
    if (isLang) {
      key = field + '_' + lang;
      const v = d[key];
      shown = (v !== undefined && v !== null && v !== '') ? v : (d[field + '_en'] ?? '');
      isMissing = es && !d[field + '_es'];
    } else {
      shown = d[field] ?? '';
    }
    if (!edit) { shown = tidy(shown); if (!shown && (tag === 'p' || tag === 'h2')) return ''; }
    const miss = (isMissing && edit) ? ' data-missing="1"' : '';
    const ed = edit ? ` data-block="${block.id}" data-field="${key}"${multi ? ' data-multi="1"' : ''}` : '';
    return `<${tag}${attrs ? ' ' + attrs : ''}${miss}${ed}>${esc(shown)}</${tag}>`;
  };
}

const FRIENDS_JS = `<script>document.querySelectorAll('form[data-friends]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('.fmsg');var d=new FormData(f);m.textContent='...';fetch('/api/friends',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:d.get('name'),email:d.get('email'),consent:d.get('consent'),website:d.get('website'),lang:document.documentElement.lang})}).then(function(r){return r.json();}).then(function(j){if(j.ok){f.innerHTML='<p class="fmsg" style="font-size:18px">'+j.message+'</p>';}else{m.textContent=j.error||'Something went wrong. Please try again.';}}).catch(function(){m.textContent='Something went wrong. Please try again.';});});});</script>`;

const ACTS_JS = `<script>document.querySelectorAll('.afilter').forEach(function(f){var grid=f.nextElementSibling;f.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){f.querySelectorAll('button').forEach(function(x){x.classList.remove('on');});b.classList.add('on');grid.querySelectorAll('.act').forEach(function(c){c.style.display=(!b.dataset.k||c.dataset.kind===b.dataset.k)?'':'none';});});});});
document.querySelectorAll('[data-dlg]').forEach(function(b){b.addEventListener('click',function(){var d=document.getElementById(b.dataset.dlg);if(d&&d.showModal)d.showModal();});});
document.querySelectorAll('.actdlg').forEach(function(d){d.addEventListener('click',function(e){if(e.target===d)d.close();});d.querySelector('.dclose').addEventListener('click',function(){d.close();});d.querySelectorAll('.dthumbs button').forEach(function(t){t.addEventListener('click',function(){var m=d.querySelector('.dmain');m.style.backgroundImage='url('+t.dataset.src+')';m.classList.add('has-img');});});});</script>`;

const ENQ_JS = `<script>(function(){var f=document.querySelector('form[data-enquiry]');if(!f)return;var qs=new URLSearchParams(location.search),about=qs.get('about'),want=['stay','retreat','event','rent','activity','help'].indexOf(qs.get('topic'));if(want>=0)f.querySelector('select').selectedIndex=want;['dates','people'].forEach(function(k){if(qs.get(k))f.elements[k].value=qs.get(k).slice(0,80);});if(about){var m=f.querySelector('textarea');m.value='About: '+about+'\\n\\n';var t=f.querySelector('select');if(want<0)t.selectedIndex=4;}
f.addEventListener('submit',function(e){e.preventDefault();var d=new FormData(f),msg=f.querySelector('.fmsg');msg.textContent='...';var body={};d.forEach(function(v,k){body[k]=v;});body.lang=document.documentElement.lang;if(window.fllTag)window.fllTag(body);fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json();}).then(function(j){if(j.ok){f.innerHTML='<b class="serif ftitle" style="padding-right:0">'+j.title+'</b><p style="font-size:17px;line-height:1.6;margin:0">'+j.message+'</p><span class="fz" aria-hidden="true"><i></i><i></i></span>';}else{msg.textContent=j.error;}}).catch(function(){msg.textContent='Something went wrong. Please email info@fincalalola.com';});});})();</script>`;

// Keeps a campaign link's tag while someone moves round the site, so their enquiry can be counted.
// It travels in the page address only: nothing is stored on the visitor's device.
const TAG_JS = `<script>(function(){var q=new URLSearchParams(location.search),t={};['utm_source','utm_campaign','utm_content'].forEach(function(k){if(q.get(k))t[k]=q.get(k).slice(0,60)});window.fllTag=function(b){for(var k in t)b[k]=t[k]};if(!t.utm_campaign)return;
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.origin!==location.origin||(a.pathname===location.pathname&&a.hash))return;var u=new URL(a.href);for(var k in t)if(!u.searchParams.has(k))u.searchParams.set(k,t[k]);a.href=u.href;},true);})();</script>`;

const CAR_JS = `<script>(function(){document.querySelectorAll('.carnav').forEach(function(n){var c=n.nextElementSibling;if(!c||!c.classList.contains('car'))return;n.addEventListener('click',function(e){var b=e.target.closest('[data-car]');if(!b)return;var card=c.firstElementChild;var w=card?card.getBoundingClientRect().width+18:c.clientWidth;c.scrollBy({left:Number(b.dataset.car)*w,behavior:'smooth'});});});})();</script>`;

// Run your event: an enquiry form in a pop-up. Saves to the Enquiries inbox like the contact form.
const EVQ_JS = `<script>(function(){document.querySelectorAll('[data-evopen]').forEach(function(b){b.addEventListener('click',function(){var d=document.getElementById(b.dataset.evopen);if(d)d.showModal();});});
document.querySelectorAll('.evdlg').forEach(function(d){d.addEventListener('click',function(e){if(e.target===d||e.target.closest('.dclose'))d.close();});});
document.querySelectorAll('form[data-evenq]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var d=new FormData(f),msg=f.querySelector('.fmsg');msg.textContent='...';
var body={name:d.get('name'),email:d.get('email'),phone:d.get('phone'),dates:d.get('dates'),people:d.get('people'),website:d.get('website'),friend:d.get('friend')?1:0,lang:document.documentElement.lang,
topic:'Event: '+d.get('kind'),message:(d.get('exclusive')?'Interested in hiring the whole Finca.\\n\\n':'')+(d.get('message')||'')};if(window.fllTag)window.fllTag(body);
fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json();}).then(function(j){if(j.ok){f.innerHTML='<b class="serif ftitle">'+j.title+'</b><p>'+j.message+'</p>';}else{msg.textContent=j.error||'Something went wrong.';}}).catch(function(){msg.textContent='Something went wrong. Please try again.';});});});})();</script>`;

const MENU = [['Retreats', '/retreats'], ['Events', '/events'], ['Stay', '/stay'], ['About', '/about'], ['Contact', '/contact']];
const SUB = {
  '/retreats': [['Retreats at Finca La Lola', '/retreats-here', 'Retiros en Finca La Lola'], ['Run your retreat here', '/host', 'Organiza tu retiro aquí']],
  '/events': [['The Cosmic Dance', '/cosmic-dance', 'The Cosmic Dance'], ['Spring Saturdays', '/spring-saturdays', 'Sábados de primavera'], ['Run your event here', '/run-your-event', 'Organiza tu evento']],
  '/stay': [['Holistic Holidays', '/holistic-holidays', 'Holistic Holidays'], ['Rooms and tents', '/rooms', 'Habitaciones y tiendas'], ['Rent the Finca', '/rent', 'Alquila la finca']],
  '/about': [['The Finca', '/the-finca', 'La finca'], ['Map', '/map', 'Mapa'], ['Getting here', '/getting-here', 'Cómo llegar'], ['Projects', '/projects', 'Proyectos']],
};
const MENU_ES = { Retreats: 'Retiros', Events: 'Eventos', Stay: 'Alójate', About: 'Sobre nosotros', Contact: 'Contacto' };

const MAP_ALT = 'Illustrated map of Andalucía with drive times from Finca La Lola: Antequera 15 minutes, Málaga 45 minutes, Granada 45 minutes, Córdoba 1 hour, Ronda 1 hour, Marbella 1 hour, Seville 2 hours.';
const MAP_ALT_ES = 'Mapa ilustrado de Andalucía con los tiempos en coche desde Finca La Lola: Antequera 15 minutos, Málaga 45 minutos, Granada 45 minutos, Córdoba 1 hora, Ronda 1 hora, Marbella 1 hora, Sevilla 2 horas.';
function mapHtml(es, id) {
  const alt = es ? MAP_ALT_ES : MAP_ALT;
  return `<button type="button" class="mapbtn" onclick="document.getElementById('${id}').showModal()" aria-label="${es ? 'Ver el mapa más grande' : 'See the map bigger'}"><img src="/explore-andalusia.png" width="1200" height="800" alt="${esc(alt)}" loading="lazy"></button><dialog id="${id}" class="mapdlg" onclick="if(event.target===this||event.target.closest('.dclose'))this.close()"><button type="button" class="dclose" aria-label="${es ? 'Cerrar' : 'Close'}">×</button><img src="/explore-andalusia.png" width="1200" height="800" alt="${esc(alt)}"></dialog>`;
}

const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
// Names of things are in Title Case (house style, 18 Dec): "Double Room, En-suite", "Bell Tent, Double or Twin".
const tc = (s) => String(s || '').split(' ').map((w, i) => (i > 0 && SMALL.has(w.toLowerCase().replace(/[(),:]/g, ''))) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const eur = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });

const MONTHS = { en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] };
// An event in a series shows only its month until its status is Confirmed. The exact date we're aiming for stays in La Casera.
export function fmtDates(e, es) {
  if (e.series && e.status !== 'confirmed' && e.starts_on) { const [y, m] = e.starts_on.split('-'); return es ? `${cap1(MONTHS.es[m - 1])} de ${y}` : `${MONTHS.en[m - 1]} ${y}`; }
  return e.date_note || e.starts_on || '';
}
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const slugOf = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Where an event's card goes: its own page, or its ticket or booking page. With neither, it isn't a link.
const eventHref = (e) => (e.page_slug ? '/' + e.page_slug : /^https:\/\//.test(e.ticket_url || '') ? e.ticket_url : '');
const openTag = (cls, href, more = '') => (href ? `<a class="${cls}"${more} href="${esc(href)}"${/^https:/.test(href) ? ' target="_blank" rel="noopener"' : ''}>` : `<div class="${cls}"${more}>`);
const closeTag = (href) => (href ? '</a>' : '</div>');

export async function renderPage(env, slug, { mode = 'live', lang = 'en', edit = false, liveView = false } = {}) {
  const page = await env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(slug).first();
  if (!page) return null;
  const col = mode === 'draft' ? 'draft_json' : 'live_json';
  const { results: blocks } = await env.DB.prepare(`SELECT id, kind, sort, is_hidden, ${col} AS data FROM blocks WHERE page_slug = ? ORDER BY sort`).bind(slug).all();
  const es = lang === 'es';
  const media = await allMedia(env), captions = new Map(media.map((m) => [m.r2_key, m.caption_en || '']));
  const used = new Set();
  const photo = (block, d, field, labelField, cls, extra) => photoBase(block, d, field, labelField, cls, extra, media, used, edit);
  // In Edit mode, photos that come from Rooms, Spaces, Activities or Events can be changed by clicking them; the choice is saved on that record.
  const recAttr = (table, id, tags) => edit ? ` data-photo="__rec" data-rec="${table}:${id}" data-tags="${esc(tags || '')}"` : '';
  const kinds = new Set(blocks.map((b) => b.kind));
  const spaces = kinds.has('spaces') ? (await env.DB.prepare("SELECT * FROM spaces WHERE is_public = 1 AND COALESCE(kind,'practice') <> 'project' ORDER BY sort, id").all()).results : [];
  const { results: allEvents } = await env.DB.prepare('SELECT * FROM events WHERE is_public = 1 OR status = \'past\' ORDER BY COALESCE(starts_on,\'9999\')').all();
  const today = new Date().toISOString().slice(0, 10);
  const coming = allEvents.filter((e) => e.is_public && !offSite(e) && e.status !== 'cancelled' && e.kind !== 'holistic_holiday' && (e.ends_on || e.starts_on || '9999') >= today);
  const pageSlugs = new Set((await env.DB.prepare('SELECT slug FROM pages').all()).results.map((p) => p.slug));
  const seriesPage = (name) => { const x = slugOf(name); return x && pageSlugs.has(x) && x !== slug ? '/' + x : ''; };
  let acts = [], actPhotos = {};
  if (kinds.has('activities')) {
    acts = (await env.DB.prepare("SELECT * FROM activities WHERE is_public = 1 ORDER BY CASE kind WHEN 'workshop' THEN 0 WHEN 'treatment' THEN 1 WHEN 'city' THEN 2 WHEN 'trip' THEN 3 ELSE 4 END, sort, id").all()).results;
    const { results: pl } = await env.DB.prepare("SELECT record_id, r2_key FROM photo_links WHERE record_type = 'activities' ORDER BY is_main DESC, sort").all();
    pl.forEach((x) => { (actPhotos[x.record_id] = actPhotos[x.record_id] || []).push(x.r2_key); });
  }
  const rooms = (kinds.has('rooms') || kinds.has('flexcalc')) ? (await env.DB.prepare('SELECT * FROM rooms WHERE is_public = 1 ORDER BY sort, id').all()).results : [];
  const facts = {};
  if (['text_photo', 'facts_list', 'friends', 'options', 'contact_form', 'faq', 'event_detail'].some((k) => kinds.has(k))) {
    const { results: fr } = await env.DB.prepare('SELECT key, label, value_en, value_es, is_public FROM facts').all();
    fr.forEach((f) => { facts[f.key] = f; });
  }
  const fact = (k) => { const f = facts[k]; if (!f || !f.is_public) return ''; return (es && f.value_es) ? f.value_es : (f.value_en || ''); };
  const links = { '/retreats-here': '/retreats-here', '/host': '/host', '/stay': '/stay', '/rooms': '/rooms', '/holistic-holidays': '/holistic-holidays', '/rent': '/rent', '/retreats': '/retreats', '/events': '/events', '/contact': '/contact' };
  const link = (v) => links[v] || (/^\/[a-z0-9-]*(\?topic=[a-z]+)?$/.test(String(v || '')) ? v : '/contact');
  let body = '';
  // Testimonials chosen for this page take the place of a typed-in quote. A page without one gets them before its last call to action.
  const tms = await testimonialsFor(env, slug, es, media);
  const showing = blocks.filter((b) => !b.is_hidden && (mode !== 'live' || b.data));
  const spot = tms.length ? showing.find((b) => b.kind === 'quote') || showing.find((b) => b.kind === 'past') || showing.find((b) => ['cta', 'contact_cta', 'event_cta', 'friends'].includes(b.kind)) : null;
  for (const b of blocks) {
    if (b.is_hidden) continue;
    if (mode === 'live' && !b.data) continue;
    if (b === spot && b.kind !== 'past') { body += testimonialsHtml(tms, es, edit); if (b.kind === 'quote') continue; }
    const d = b.data ? JSON.parse(b.data) : {};
    const T = makeT(b, d, lang, edit);
    if (b.kind === 'land_map' || b.kind === 'finca_map') { body += await mapBlock(env, { b, T, es, edit, mode }); continue; }
    if (MORE[b.kind]) {
      body += MORE[b.kind]({ b, d, T, photo, es, edit, link, captions });
    } else if (b.kind === 'hero') {
      const p = photo(b, d, 'photo', 'photo_label'), film = vimeoId(d.film);
      body += `<section class="hero">${p.open}${p.label}${film && !edit ? `<div class="film" data-film="${film}"></div>` : ''}</div><div class="over" style="pointer-events:none">${T('h1', 'title', 'class="serif" style="pointer-events:auto"')}${T('p', 'sub', 'style="pointer-events:auto"')}<div style="display:flex;flex-wrap:wrap;gap:12px;pointer-events:auto"><a class="btn" href="${esc(link(d.link1 || '/events'))}">${T('span', 'btn1')}</a><a class="btn2" href="${esc(link(d.link2 || '/retreats'))}">${T('span', 'btn2')}</a></div>${edit ? `<p style="font-size:13px;margin:16px 0 0;pointer-events:auto">Film on larger screens (Vimeo link, or empty for none): ${T('span', 'film', 'style="background:rgba(25,25,25,.6);padding:3px 8px;display:inline-block;min-width:120px"')}</p>` : ''}</div></section><div class="band1"></div><div class="band2"></div>`;
    } else if (b.kind === 'intro') {
      body += `<section class="wrap" style="padding-bottom:32px;text-align:center">${T('p', 'eyebrow', 'class="eye" style="margin-bottom:12px"')}${T('h2', 'title', 'class="serif big"')}</section>`;
    } else if (b.kind === 'doors') {
      const links = ['/retreats', '/events', '/stay'];
      body += `<section class="wrap" style="padding-top:16px"><div class="doors">${[1, 2, 3].map((i) => { const p = photo(b, d, 'p' + i, 'p' + i + '_label', '', 'aspect-ratio:4/5;'); return `<a href="${links[i - 1]}" style="text-decoration:none;color:inherit;display:block">${p.open}${p.label}</div>${T('h3', 't' + i, 'class="serif"')}${T('p', 'x' + i)}</a>`; }).join('')}</div></section>`;
    } else if (b.kind === 'events') {
      // Confirmed ones first, then by date. A whole series can show as one card that leads to its own page.
      const mine = coming.filter((e) => !d.kind || d.kind.split(',').includes(e.kind)).sort((x, y) => (y.status === 'confirmed') - (x.status === 'confirmed'));
      const cards = [], seen = new Set();
      mine.forEach((e) => {
        const to = d.series_card === '1' && seriesPage(e.series);
        if (!to) return cards.push({ when: fmtDates(e, es), name: es && e.title_es ? e.title_es : e.title_en, text: es && e.summary_es ? e.summary_es : e.summary_en, href: eventHref(e), photo: e.photo || (pickBest(media, String(e.title_en).toLowerCase(), used) || {}).r2_key, rec: recAttr('events', e.id, String(e.title_en).toLowerCase()) });
        if (seen.has(e.series)) return undefined;
        seen.add(e.series);
        const all = mine.filter((x) => x.series === e.series && x.starts_on), ms = [...new Set(all.map((x) => x.starts_on.slice(0, 7)))], M = MONTHS[es ? 'es' : 'en'], name = (m) => M[Number(m.slice(5)) - 1];
        const y = ms.length ? ms[ms.length - 1].slice(0, 4) : '', w = ms.map(name), withPhoto = all.find((x) => x.photo);
        return cards.push({ when: w.length ? `${cap1(w.length > 1 ? w[0] + (es ? ' y ' : ' and ') + w[w.length - 1] : w[0])} ${es ? 'de ' : ''}${y}` : '', name: es && d.series_name_es ? d.series_name_es : e.series, text: (es && d.series_text_es) || d.series_text_en || '', href: to, photo: d.series_photo || (withPhoto && withPhoto.photo), rec: '' });
      });
      if (!d.kind) cards.splice(4);
      const own = d.own_title_en ? `<a class="card ecard own" href="${esc(link(d.own_link))}">${d.own_photo ? `<div class="ei" style="background-image:url('${esc(src(d.own_photo))}')"></div>` : ''}<div class="et">${T('b', 'own_title')}${T('span', 'own_text')}<em>${T('span', 'own_btn')} →</em></div></a>` : '';
      cards.forEach((c) => { if (c.photo) used.add(c.photo); });
      const pics = cards.some((c) => c.photo);
      body += `<section${d.bg === 'none' ? '' : ' style="background:#F5EEDB"'}><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">${T('h2', 'title', 'class="serif big"')}${d.link_en ? `<a href="${esc(link(d.link_to || '/events'))}" style="font-weight:600">${T('span', 'link')}</a>` : ''}</div>${d.intro_en ? T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0;max-width:760px"') : ''}<div class="cards"${cards.length + (own ? 1 : 0) < 3 ? ` style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))${cards.length + (own ? 1 : 0) === 1 ? ';max-width:560px' : ''}"` : ''}>${cards.map((c) => `${openTag('card ecard', c.href)}${pics ? `<div class="ei"${c.photo ? ` style="background-image:url('${esc(src(c.photo))}')"` : ''}${c.rec}></div>` : ''}<div class="et"><small>${esc(c.when)}</small><b>${esc(c.name)}</b><span>${esc(tidy(c.text))}</span>${c.href ? `<em>${es ? 'Más información' : 'Find out more'} →</em>` : ''}</div>${closeTag(c.href)}`).join('')}${own}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These cards come from Events in La Casera. Change dates and wording there.</p>' : ''}</div></section>`;
    } else if (b.kind === 'day') {
      const p = photo(b, d, 'photo', 'photo_label', '', 'aspect-ratio:4/5;');
      body += `<section class="wrap split">${p.open}${p.label}</div><div style="display:flex;flex-direction:column;gap:18px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('div', 'rows', 'class="rows"', true)}<a class="btn" href="/stay" style="align-self:flex-start">${T('span', 'btn')}</a></div></section>`;
    } else if (b.kind === 'figures') {
      body += `<section class="figs"><div class="g">${[1, 2, 3, 4].map((i) => `<div>${T('div', 'n' + i, 'class="n"')}${T('div', 'l' + i, 'style="font-size:15px"')}</div>`).join('')}</div></section>`;
    } else if (b.kind === 'quote') {
      body += `<section class="quote">${T('p', 'quote')}${T('div', 'who', 'style="font-size:15px;color:#4a4a42;margin-top:16px"')}</section>`;
    } else if (b.kind === 'cta') {
      const p = photo(b, d, 'photo', 'photo_label');
      body += `<section class="cta"><div class="split"><div class="txt">${T('p', 'eyebrow', 'class="eye" style="color:#191919"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.55;margin:0"')}<a class="btn" href="${esc(link(d.link || '/host'))}" style="align-self:flex-start">${T('span', 'btn')}</a></div>${p.open}${p.label}</div></div></section>`;
    } else if (b.kind === 'spaces') {
      const list = spaces.filter((x) => !d.only || d.only.split(',').includes(x.kind || 'practice'));
      body += `<section${d.bg === 'white' ? ' style="background:#F5EEDB"' : ''}><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="${d.style === 'feature' ? 'fspaces' : 'spaces'}">${list.map((x) => {
        let ph = x.photo;
        if (!ph) { const tag = String(x.name_en || '').toLowerCase().replace(/\s*\(.*\)\s*/g, '').trim(); const m = pickBest(media, tag, used); if (m) { ph = m.r2_key; used.add(ph); } else if (!edit) ph = (pickBest(media, tag) || {}).r2_key; }
        const facts2 = [x.size, x.capacity ? (es ? 'Hasta ' + x.capacity + ' personas' : 'Up to ' + x.capacity + ' people') : ''].filter(Boolean).join(' · ');
        const name = String(es && x.name_es ? x.name_es : x.name_en).replace(/\s*\(.*\)\s*/g, ' ').trim();
        const tag = es && x.tagline_es ? x.tagline_es : x.tagline_en;
        const desc = es && x.description_es ? x.description_es : x.description_en;
        if (d.style === 'feature') {
          const chips = [x.capacity ? (es ? 'Hasta ' + x.capacity + ' personas' : 'Up to ' + x.capacity + ' people') : '', x.size].filter(Boolean).map((c) => `<span class="chip">${esc(c)}</span>`).join('');
          return `<article class="fspace">${!ph && !edit ? '' : `<div class="photo ${ph ? 'has-img' : ''}" style="${ph ? `background-image:url('/media/${encodeURI(ph)}')` : ''}"${recAttr('spaces', x.id, String(x.name_en || '').toLowerCase().replace(/\s*\(.*\)\s*/g, '').trim())}><span class="ph-label">${esc(name)}</span></div>`}<div class="ft"><b class="serif">${esc(name)}</b>${tag ? `<i>${esc(tag)}</i>` : ''}${tidy(desc) ? `<span>${esc(tidy(desc))}</span>` : ''}<div class="chips">${chips}</div></div></article>`;
        }
        return `<article class="space">${!ph && !edit ? '' : `<div class="photo ${ph ? 'has-img' : ''}" style="aspect-ratio:3/2;border-radius:0;${ph ? `background-image:url('/media/${encodeURI(ph)}')` : ''}"${recAttr('spaces', x.id, String(x.name_en || '').toLowerCase().replace(/\s*\(.*\)\s*/g, '').trim())}><span class="ph-label">${esc(name)}</span></div>`}<div class="st"><b class="serif">${esc(name)}</b>${tag ? `<i>${esc(tag)}</i>` : ''}${facts2 ? `<small>${esc(facts2)}</small>` : ''}${tidy(desc) ? `<span>${esc(tidy(desc))}</span>` : ''}</div></article>`;
      }).join('')}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These come from Facilities in La Casera: names, headlines, descriptions, photos and the "Show on the website" switch.</p>' : ''}</div></section>`;
    } else if (b.kind === 'past') {
      const evs = allEvents.filter((e) => e.status === 'past' && (!d.kind || d.kind.split(',').includes(e.kind)));
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:24px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}<div class="pastlist">${evs.map((e) => `<div class="prow"><small>${esc(e.date_note || e.starts_on || '')}</small><b>${esc(es && e.title_es ? e.title_es : e.title_en)}</b><span>${esc(e.who || '')}</span></div>`).join('')}</div>${d.quote_en && !tms.length ? `<blockquote class="pq">${T('span', 'quote')}<cite>${T('span', 'who')}</cite></blockquote>` : ''}${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">Past events come from Events in the dashboard (status: past).</p>' : ''}</section>`;
      if (b === spot) body += testimonialsHtml(tms, es, edit);
    } else if (b.kind === 'options') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="opts">${[1, 2, 3].map((i) => { const f = d['f' + i] ? fact(d['f' + i]) : ''; return `<div class="opt opt${i}">${T('b', 't' + i, 'class="serif"')}${T('span', 'x' + i)}<strong>${esc(f || (es ? 'Precio a consultar' : 'Ask us for a price'))}</strong></div>`; }).join('')}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">Prices come from House info (Prices). Empty ones show "Ask us for a price".</p>' : ''}</section>`;
    } else if (b.kind === 'steps') {
      const rows = (edit ? String : tidy)((es && d.rows_es) ? d.rows_es : (d.rows_en || '')).split('\n').filter(Boolean);
      body += `<section${d.bg === 'white' ? ' style="background:#F5EEDB"' : ''}><div class="wrap split" style="align-items:start"><div style="display:flex;flex-direction:column;gap:16px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.6;margin:0"')}</div><div>${edit ? T('div', 'rows', 'class="steps" style="white-space:pre-line;line-height:2;font-size:17px"', true) : `<ol class="steps">${rows.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>`}</div></div></section>`;
    } else if (b.kind === 'contact_cta') {
      body += `<section class="friends"><div class="wrap split"><div style="display:flex;flex-direction:column;gap:14px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.6;margin:0"')}</div><div><a class="btn" href="/contact" style="font-weight:700">${T('span', 'btn')}</a></div></div></section>`;
    } else if (b.kind === 'points') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:32px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="points${[1, 2, 3, 4, 5, 6].filter((i) => d['t' + i + '_en']).length === 4 ? ' four' : ''}">${[1, 2, 3, 4, 5, 6].filter((i) => d['t' + i + '_en']).map((i) => `<div class="pt">${T('b', 't' + i, 'class="serif"')}${T('span', 'x' + i)}${d['l' + i] ? `<a href="${esc(link(d['l' + i]))}" style="font-weight:700;margin-top:auto">${es ? 'Más información' : 'Find out more'} →</a>` : ''}</div>`).join('')}</div></section>`;
    } else if (b.kind === 'values') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:32px"><div style="text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0;max-width:680px"')}</div><div class="vals">${[1, 2, 3, 4, 5, 6].map((i) => { const p = photo(b, d, 'p' + i, 'p' + i + '_label', '', 'aspect-ratio:4/3;'); return `<div class="val">${p.open}${p.label}</div>${T('h3', 'v' + i, 'class="serif"')}${T('p', 'x' + i)}</div>`; }).join('')}</div></section>`;
    } else if (b.kind === 'page_hero') {
      const p = photo(b, d, 'photo', 'photo_label');
      body += `<section class="hero sm" style="min-height:${d.btn_en ? 500 : 440}px">${p.open}${p.label}</div><div class="over" style="pointer-events:none;padding-bottom:52px">${T('p', 'eyebrow', 'class="eye" style="color:#F1DDA9;pointer-events:auto;margin-bottom:10px"')}${T('h1', 'title', 'class="serif" style="pointer-events:auto"')}${T('p', 'sub', 'style="pointer-events:auto;margin-bottom:0"')}${d.btn_en ? `<a class="btn" href="${esc(link(d.link))}" style="pointer-events:auto;margin-top:22px">${T('span', 'btn')}</a>` : ''}</div></section><div class="band1"></div><div class="band2"></div>`;
    } else if (b.kind === 'booking') {
      // Until Beds24 is connected this only starts a message to us, with the dates filled in.
      body += `<section id="book" style="max-width:1200px;margin:0 auto;padding:36px 40px 0"><form class="booking" data-ask="${slug === 'rent' ? 'rent' : 'stay'}" onsubmit="return false"><label>${es ? 'Llegada' : 'Arrive'}<input type="date" name="from"></label><label>${es ? 'Salida' : 'Leave'}<input type="date" name="to"></label><label>${es ? 'Personas' : 'Guests'}<input type="number" name="people" min="1" value="2"></label><button class="btn" type="submit" style="border:0;font:inherit;font-weight:600;cursor:pointer">${es ? 'Pregunta por estas fechas' : 'Ask about these dates'}</button>${T('span', 'note', 'class="bnote"')}</form></section>${edit ? '' : `<script>document.querySelector('form[data-ask]').addEventListener('submit',function(e){e.preventDefault();var f=e.target,d=function(v){return v?v.split('-').reverse().join('/'):''},w=[d(f.from.value),d(f.to.value)].filter(Boolean).join(' ${es ? 'a' : 'to'} ');location.href=(location.pathname.indexOf('/live/')===0?'/live':location.pathname.indexOf('/preview/')===0?'/preview':'')+'/contact?topic='+f.dataset.ask+(w?'&dates='+encodeURIComponent(w):'')+'&people='+encodeURIComponent(f.people.value||'')})</script>`}`;
    } else if (b.kind === 'tiles') {
      body += `<section class="wrap"><div class="tiles">${[1, 2, 3].map((i) => { if (!d['t' + i + '_en'] && !d['t' + i]) return ''; const p = photo(b, d, 'p' + i, 'p' + i + '_label', '', 'aspect-ratio:3/2;border-radius:0;'); const bg = i === 1 ? '#F0A33A' : (i === 3 ? '#A73E46' : '#FFFCF5'); const fg = i === 3 ? '#FBF8EF' : '#191919'; return `<a class="tile" href="${link(d['l' + i])}" style="background:${bg};color:${fg}">${p.open}${p.label}</div><div class="tt">${T('small', 'e' + i)}${T('b', 't' + i, 'class="serif"')}${T('span', 'x' + i)}<em>${es ? 'Ver más' : 'Read more'} →</em></div></a>`; }).join('')}</div></section>`;
    } else if (b.kind === 'text_photo') {
      const p = photo(b, d, 'photo', 'photo_label', '', 'aspect-ratio:4/3;');
      const f = d.fact ? fact(d.fact) : '';
      const flip = d.flip === '1';
      const txt = `<div style="display:flex;flex-direction:column;gap:16px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.6;margin:0;white-space:pre-line"', true)}${f ? `<p class="factline">${esc(f)}</p>` : ''}${d.btn_en ? `<a class="btn" href="${link(d.link)}" style="align-self:flex-start">${T('span', 'btn')}</a>` : ''}</div>`;
      body += `<section${d.bg ? ` style="background:${d.bg === 'white' ? '#F5EEDB' : '#F1DDA9'}"` : ''}><div class="wrap split">${flip ? txt + p.open + p.label + '</div>' : p.open + p.label + '</div>' + txt}</div></section>`;
    } else if (b.kind === 'rooms') {
      const listed = d.only ? rooms.filter((r) => d.only.split(',').includes(r.kind)) : rooms;
      // The price table on Host with Us shows rooms as groups use them: where "For groups" is filled in, it replaces the holiday beds and note.
      const raw = d.style === 'table' ? listed.map((r) => (r.group_sleeps != null ? { ...r, sleeps: r.group_sleeps, beds: r.group_beds || r.beds, price_note: r.group_note || '' } : r)) : listed;
      // Rooms that are the same type, layout, bathroom and price show as one card ("4 like this").
      const BATH_ES = { 'en-suite': 'baño privado', shared: 'baño compartido', 'own toilet': 'aseo propio', 'shower block': 'duchas compartidas' };
      const groups = new Map();
      raw.forEach((r) => {
        // Bell tents always group ("10 × Bell tent"); house rooms group only in the price table, as each has its own description.
        const k = (r.kind === 'bell_tent' || (r.kind === 'room' && d.style === 'table')) ? [r.kind, r.beds, r.bathroom, r.price_night].join('|') : 'one|' + r.id;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      });
      const list = [...groups.values()].map((g) => {
        let r = g.find((x) => x.photo) || g[0];
        if (!r.photo) {
          const f = g[0];
          const want = f.kind === 'bell_tent' ? 'bell tent' : f.kind === 'pitch' ? 'campervan' : (/single/i.test(f.beds || '') ? 'single room' : 'double room');
          const m = pickBest(media, want, used);
          if (m) { used.add(m.r2_key); r = { ...r, photo: m.r2_key }; }
        }
        const first = g[0];
        const isRoom = first.kind === 'room' && g.length > 1;
        const bath = first.bathroom === 'shared' ? (es ? BATH_ES.shared : 'shared bathroom') : (es ? (BATH_ES[first.bathroom] || first.bathroom) : first.bathroom);
        const isTent = first.kind === 'bell_tent' && g.length > 1;
        const name = isRoom ? (es ? `Habitación ${String(first.beds || '').toLowerCase()}, ${bath}` : tc(`${String(first.beds || '').toLowerCase()} room, ${bath}`)) : isTent ? (es ? `Tienda campana, ${String(first.beds || '').toLowerCase()}` : tc(`Bell tent, ${String(first.beds || '').toLowerCase()}`)) : (es && first.name_es ? first.name_es : first.name_en);
        const desc = (g.find((x) => x.description_en) || {});
        const named = isRoom || isTent;
        return { ...first, photo: r.photo, name_en: named ? name : first.name_en, name_es: named ? name : (first.name_es || first.name_en), bathroom: isRoom ? '' : first.bathroom, beds: (isRoom || isTent) ? '' : first.beds, description_en: desc.description_en || '', description_es: desc.description_es || '', count: g.length };
      });
      const KIND_ES = { room: 'Habitación', apartment: 'Apartamento', bell_tent: 'Tienda campana', pitch: 'Parcela' };
      if (d.style === 'table') {
        // The shared-tent bed is a way of selling a tent, not extra beds, so it is left out of the totals.
        const counted = raw.filter((r) => ['room', 'apartment', 'bell_tent'].includes(r.kind) && !(r.kind === 'bell_tent' && Number(r.sleeps) === 1));
        const houseBeds = counted.filter((r) => r.kind !== 'bell_tent').reduce((n, r) => n + (Number(r.sleeps) || 0), 0);
        const label = (r) => r.count > 1 ? `${r.count} × ${r.name_en}` : r.name_en;
        body += `<section style="background:#F5EEDB"><div class="wrap split" style="align-items:start"><div style="display:flex;flex-direction:column;gap:16px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.6;margin:0"')}<div class="bigfigs"><div><b class="serif">${houseBeds}</b><span>${es ? 'camas en la casa' : 'beds in the house'}</span></div></div>${T('p', 'note', 'style="font-size:14px;color:#4a4a42;margin:0"')}</div><div class="rtable"><div class="rhead"><span>${es ? 'Alojamiento' : 'Sleeping'}</span><span>${es ? 'Personas' : 'Sleeps'}</span><span>${es ? 'Noche' : 'Night'}</span><span>${es ? 'Semana' : 'Week'}</span></div>${list.map((r) => `<div class="rrow"><span><b>${esc(label(r))}</b>${r.beds || r.bathroom || r.price_note ? `<small>${esc([r.beds, r.bathroom, r.price_note].filter(Boolean).join(' · '))}</small>` : ''}</span><span>${esc(r.count > 1 ? r.count * (Number(r.sleeps) || 0) : (r.sleeps || ''))}</span><span>${r.price_night ? '€' + esc(eur(r.price_night)) : ''}</span><span>${r.price_week ? '€' + esc(eur(r.price_week)) : ''}</span></div>`).join('')}</div></div></section>`;
        continue;
      }
      body += `<section style="background:#F5EEDB"><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="rooms">${list.map((r) => { const img = r.photo ? `background-image:url('/media/${encodeURI(r.photo)}')` : ''; const meta = [r.beds, r.bathroom, r.sleeps ? (es ? 'Hasta ' + r.sleeps + (r.sleeps > 1 ? ' personas' : ' persona') : 'Sleeps ' + r.sleeps) : '', r.count > 1 ? (es ? r.count + ' como esta' : r.count + ' like this') : ''].filter(Boolean).join(' · '); return `<div class="room"><div class="photo ${r.photo ? 'has-img' : ''}" style="aspect-ratio:3/2;border-radius:0;${img}"${recAttr('rooms', r.id, 'bell tent, rooms')}><span class="ph-label">${esc(r.name_en)}</span></div><div class="rt"><b>${esc(es && r.name_es ? r.name_es : r.name_en)}</b><small>${esc(meta)}</small>${r.description_en ? `<span>${esc(es && r.description_es ? r.description_es : r.description_en)}</span>` : ''}${r.price_night ? `<strong>€${esc(eur(r.price_night))}<i> ${es ? 'por noche' : 'a night'}</i></strong>` : ''}${r.price_week ? `<span class="wk">€${esc(eur(r.price_week))} ${es ? 'por semana' : 'a week'}${r.price_2weeks ? ` · €${esc(eur(r.price_2weeks))} ${es ? 'por dos semanas' : 'for two weeks'}` : ''}</span>` : ''}${r.price_note ? `<span class="wk">${esc(r.price_note)}</span>` : ''}</div></div>`; }).join('')}</div>${T('p', 'note', 'style="font-size:14px;color:#4a4a42;margin:0"')}${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These come from Rooms in La Casera: names, prices, photos and the "Show on the website" switch.</p>' : ''}</div></section>`;
    } else if (b.kind === 'pills') {
      const items = String((es && d.items_es) ? d.items_es : (d.items_en || '')).split('\n').filter(Boolean);
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:20px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}<div class="pills">${items.map((x) => `<span>${esc(x)}</span>`).join('')}</div>${edit ? `<p style="margin:0;font-size:13px;color:#4a4a42">Edit the list here, one per line:</p>${T('div', 'items', 'class="rows" style="background:#fff;border:1px dashed #cfc8a6;padding:12px;border-radius:8px;line-height:1.7"', true)}` : ''}${T('p', 'note', 'style="font-size:14px;color:#4a4a42;margin:0"')}</section>`;
    } else if (b.kind === 'facts_list') {
      const keys = String(d.keys || '').split(',').map((x) => x.trim()).filter(Boolean);
      const rowsHtml = keys.map((k) => { const f = facts[k]; const v = fact(k); if (!f || !v) return ''; return `<div class="frow"><b>${esc(f.label)}</b><span>${esc(v)}</span></div>`; }).join('');
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:20px;padding-top:56px">${T('h2', 'title', 'class="serif big"')}<div class="flist">${rowsHtml}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These lines come from House info in the dashboard.</p>' : ''}</section>`;
    } else if (b.kind === 'series') {
      const evs = coming.filter((e) => e.series === d.series), whole = d.style !== 'grid' && seriesPage(d.series);
      body += `<section style="background:#F5EEDB"><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}${whole ? `<a href="${esc(whole)}" style="font-weight:700">${es ? 'Ver la serie completa' : 'See the whole series'} →</a>` : ''}</div>${d.style === 'grid' ? '' : `<div class="carnav" aria-hidden="false"><button type="button" data-car="-1" aria-label="${es ? 'Anterior' : 'Previous'}">‹</button><button type="button" data-car="1" aria-label="${es ? 'Siguiente' : 'Next'}">›</button></div>`}<div class="series ${d.style === 'grid' ? 'grid' : 'car'}" tabindex="0" aria-label="${esc(d.series || '')}">${evs.map((e, i) => { const m = e.photo ? { r2_key: e.photo } : pickBest(media, String(e.title_en || '').toLowerCase() + ', ' + (d.tags || ''), used); if (m) used.add(m.r2_key); return `<article class="sev"><div class="photo ${m ? 'has-img' : ''}" style="aspect-ratio:1/1;border-radius:0;${m ? `background-image:url('/media/${encodeURI(m.r2_key)}')` : ''}"${recAttr('events', e.id, String(e.title_en || '').toLowerCase())}>${edit ? `<span class="ph-label">${esc(e.title_en)}</span>` : ''}<span class="snum serif">${i + 1}</span></div><div class="st"><small>${esc(fmtDates(e, es))}</small><b class="serif">${esc(es && e.title_es ? e.title_es : e.title_en)}</b><span>${esc(es && e.summary_es ? e.summary_es : (e.summary_en || ''))}</span><em>${esc(e.price_note || '')}</em>${e.page_slug ? `<a class="smore" href="/${esc(e.page_slug)}">${es ? 'Más información' : 'Find out more'} →</a>` : ''}</div></article>`; }).join('')}${d.finale_en ? `<article class="sev finale"><div class="st"><small>${T('span', 'finale_date')}</small><b class="serif">${T('span', 'finale')}</b><span>${T('span', 'finale_text')}</span><a class="btn" href="/cosmic-dance" style="align-self:flex-start;margin-top:8px">${es ? 'Más información' : 'Find out more'}</a></div></article>` : ''}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These come from Events in the dashboard: any public event with this series name.</p>' : ''}</div></section>`;
      body += CAR_JS;
    } else if (b.kind === 'calendar') {
      const evs = coming.filter((e) => !(e.series && !e.starts_on));
      const KL = { festival: es ? 'Festival' : 'Festival', retreat: es ? 'Retiro' : 'Retreat', holistic_holiday: 'Holistic Holidays', day_event: es ? 'Día especial' : 'Day event', private: es ? 'Privado' : 'Private' };
      const MON = es ? ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const groups = new Map();
      evs.forEach((e) => { const k = e.starts_on ? e.starts_on.slice(0, 7) : 'zzzz'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); });
      const keys = [...groups.keys()].sort();
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:24px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}<div class="afilter" role="group">${[['', es ? 'Todo' : 'Everything'], ...Object.entries(KL)].filter(([k]) => !k || evs.some((e) => e.kind === k)).map(([k, l], i) => `<button type="button" data-k="${k}"${i === 0 ? ' class="on"' : ''}>${esc(l)}</button>`).join('')}</div><div class="cal">${keys.map((k) => `<div class="cmonth"><h3 class="serif">${k === 'zzzz' ? (es ? 'Fechas por confirmar' : 'Dates to come') : esc(MON[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4))}</h3>${groups.get(k).map((e) => { const h = eventHref(e); return `${openTag('crow act', h, ` data-kind="${esc(e.kind)}"`)}<small>${esc(fmtDates(e, es))}</small><span><b>${esc(es && e.title_es ? e.title_es : e.title_en)}</b>${e.summary_en ? `<i>${esc(tidy(es && e.summary_es ? e.summary_es : e.summary_en))}</i>` : ''}</span><em>${esc(KL[e.kind] || '')}</em>${closeTag(h)}`; }).join('')}</div>`).join('')}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">The calendar comes from Events in the dashboard: public events, apart from ideas and those that are on hold or past.</p>' : ''}</section>`;
    } else if (b.kind === 'event_detail') {
      const e = allEvents.find((x) => x.title_en === d.event);
      const rows = e ? [[es ? 'Cuándo' : 'When', fmtDates(e, es)], [es ? 'Entradas' : 'Tickets', e.price_note], [es ? 'Dónde' : 'Where', fact('address')]].filter((x) => x[1]) : [];
      body += `<section style="background:#F0A33A"><div class="wrap split"><div style="display:flex;flex-direction:column;gap:14px">${T('p', 'eyebrow', 'class="eye" style="color:#7a2a31"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.6;margin:0"')}${e && e.ticket_url ? `<a class="btn" href="${esc(e.ticket_url)}" style="align-self:flex-start">${es ? 'Comprar entradas' : 'Get tickets'}</a>` : `<span class="btn" style="align-self:flex-start;opacity:.85">${es ? 'Entradas próximamente' : 'Tickets on sale soon'}</span>`}${e && seriesPage(e.series) ? `<a href="${esc(seriesPage(e.series))}" style="color:#191919;font-weight:700">${es ? 'Ver toda la serie' : `See all the ${esc(e.series)}`} →</a>` : ''}</div><div class="flist" style="background:#FFFCF5;border-radius:12px;padding:8px 24px;border:0">${rows.map(([k, v]) => `<div class="frow" style="grid-template-columns:120px minmax(0,1fr)"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div></div>${edit ? '<p class="wrap" style="margin:0;padding-top:0;font-size:13px;color:#4a4a42">Dates, prices and the ticket link come from this event in Events.</p>' : ''}</section>`;
    } else if (b.kind === 'map') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:24px;padding-bottom:40px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div>${mapHtml(es, 'map' + b.id)}</section>`;
    } else if (b.kind === 'team') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="team">${[1, 2, 3, 4, 5, 6].filter((i) => d['n' + i]).map((i) => { const p = photo(b, d, 'p' + i, 'p' + i + '_label', '', 'aspect-ratio:1/1;border-radius:50%;'); return `<div class="tm">${edit || p.has ? `${p.open}${p.label}</div>` : ''}${T('b', 'n' + i, 'class="serif"')}${T('span', 'r' + i)}</div>`; }).join('')}</div></section>`;
    } else if (b.kind === 'faq') {
      const items = String((es && d.items_es) ? d.items_es : (d.items_en || '')).split('\n').filter((x) => x.includes('|')).map((x) => x.split('|').map((y) => y.trim())).map(([q, a]) => [q, edit ? a : tidy(a)]).filter(([, a]) => edit || a);
      body += `<section${d.bg === 'white' ? ' style="background:#F5EEDB"' : ''}><div class="wrap" style="display:flex;flex-direction:column;gap:20px;max-width:900px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${edit ? `<p style="margin:0;font-size:13px;color:#4a4a42">One question per line: question | answer</p>${T('div', 'items', 'class="rows" style="background:#fff;border:1px dashed #cfc8a6;padding:12px;border-radius:8px;line-height:1.7"', true)}` : `<div class="faqs">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a || '')}</p></details>`).join('')}</div>`}</div></section>`;
    } else if (b.kind === 'contact_form') {
      const phone = fact('phone');
      body += `<section class="wrap split" style="align-items:start"><form class="fform cform" data-enquiry="1"><b class="serif ftitle" style="padding-right:0">${T('span', 'title')}</b><span class="fsub">${T('span', 'sub')}</span><div class="frow2"><label>${es ? 'Nombre' : 'Name'}<input name="name" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="email"></label></div><div class="frow2"><label>${es ? 'Teléfono (opcional)' : 'Phone (optional)'}<input name="phone" autocomplete="tel"></label><label>${es ? '¿Sobre qué?' : 'What is it about?'}<select name="topic">${(es ? ['Una estancia o Holistic Holidays', 'Organizar un retiro', 'Un evento o fiesta', 'Alquilar la finca', 'Una actividad o excursión', 'Ayudar en un proyecto', 'Otra cosa'] : ['A stay or Holistic Holiday', 'Hosting a retreat', 'An event or party', 'Renting the Finca', 'An activity or trip', 'Helping on a project', 'Something else']).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label></div><div class="frow2"><label>${es ? 'Fechas (si las tienes)' : 'Dates, if you have them'}<input name="dates"></label><label>${es ? 'Personas' : 'How many people'}<input name="people" inputmode="numeric"></label></div><label>${es ? 'Mensaje' : 'Message'}<textarea name="message" rows="5" required></textarea></label><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><label class="consent"><input type="checkbox" name="friend" value="1"> <span>${es ? 'Hazme también Amigo de La Lola (noticias y un 10% de descuento en 2027).' : 'Also make me a Friend of La Lola (news, and 10% off 2027 bookings).'}</span></label><button class="btn fsend" type="submit">${es ? 'Enviar' : 'Send'}</button><p class="fmsg" role="status"></p><span class="fz" aria-hidden="true"><i></i><i></i></span></form><div style="display:flex;flex-direction:column;gap:20px"><div class="findus">${T('b', 'find', 'class="serif"')}<span>Finca La Lola<br>Venta Aguas Malas, A-7200<br>29315 Archidona, Málaga</span><a href="mailto:info@fincalalola.com">info@fincalalola.com</a>${phone ? `<a href="tel:${esc(phone.replace(/\s/g, ''))}">${esc(phone)}</a>` : ''}<a href="/getting-here" style="color:#F1DDA9">${es ? 'Cómo llegar' : 'How to get here'}</a></div>${d.map === '1' ? mapHtml(es, 'map' + b.id) : (() => { const p = photo(b, d, 'photo', 'photo_label', '', 'aspect-ratio:4/3;'); return p.open + p.label + '</div>'; })()}</div></section>`;
    } else if (b.kind === 'flexcalc') {
      // Prices come from Rooms and tents, so the calculator always matches the price table.
      const n = (v) => Number(v) || 0;
      const housePair = Math.min(...rooms.filter((r) => r.kind === 'room' && n(r.sleeps) >= 2 && n(r.price_night)).map((r) => n(r.price_night)), 9999);
      const single = (rooms.find((r) => r.kind === 'room' && n(r.sleeps) === 1 && n(r.price_night)) || {}).price_night || 0;
      const tent = (rooms.find((r) => r.kind === 'bell_tent' && n(r.sleeps) === 2 && n(r.price_night)) || {}).price_night || 0;
      const nSingles = rooms.filter((r) => r.kind === 'room' && n(r.sleeps) === 1).length;
      const nTents = rooms.filter((r) => r.kind === 'bell_tent' && n(r.sleeps) === 2).length;
      const space = n(d.space_day) || 250, food = n(d.food_pp) || 50;
      const lab = (en, sp) => es ? sp : en;
      body += `<section class="wrap" id="flexible" style="display:flex;flex-direction:column;gap:32px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div>
<div class="points four">${[1, 2, 3, 4].map((i) => `<div class="pt">${T('b', 't' + i, 'class="serif"')}${T('span', 'x' + i)}</div>`).join('')}</div>
<div class="split" style="align-items:stretch"><form class="fform calc" data-calc data-pair="${housePair}" data-single="${single}" data-tent="${tent}" data-space="${space}" data-food="${food}" onsubmit="return false"><b class="serif ftitle" style="padding-right:0">${T('span', 'calc')}</b>
<div class="frow2"><label>${lab('Nights', 'Noches')}<input name="nights" type="number" min="1" max="28" value="5"></label><label>${lab('Days of practice', 'Días de práctica')}<input name="days" type="number" min="0" max="28" value="5"></label></div>
<label>${lab('People sharing rooms in the house', 'Personas compartiendo habitación en la casa')} <small class="hint">${lab('Two to a room, from', 'Dos por habitación, desde')} €${eur(housePair)} ${lab('a room', 'la habitación')}</small><input name="house" type="number" min="0" max="16" value="6"></label>
<label>${lab('People in single rooms', 'Personas en habitación individual')} <small class="hint">€${eur(single)} ${lab('a night, up to', 'la noche, hasta')} ${nSingles}</small><input name="singles" type="number" min="0" max="${nSingles}" value="2"></label>
<label>${lab('People sharing bell tents', 'Personas compartiendo tienda campana')} <small class="hint">${lab('Two to a tent', 'Dos por tienda')}, €${eur(tent)} ${lab('a tent', 'la tienda')}</small><input name="tents" type="number" min="0" max="${nTents * 2}" value="0"></label>
<label class="consent"><input type="checkbox" name="food" checked> <span>${lab(`Lunch and dinner from our kitchen, about €${food} per person a day`, `Comida y cena de nuestra cocina, unos ${food} € por persona al día`)}</span></label>
<span class="fz" aria-hidden="true"><i></i><i></i></span></form>
<div class="findus calcout" aria-live="polite"><b class="serif">${lab('Your estimate', 'Tu presupuesto')}</b><div class="crows"></div><div class="ctotal"></div><span class="cpp"></span><a class="btn" data-ask href="/contact" style="align-self:flex-start;background:#F0A33A;color:#191919;margin-top:6px">${lab('Ask us for a proposal', 'Pídenos una propuesta')}</a>${T('small', 'calcnote', 'style="font-size:14px;line-height:1.5;color:#F1DDA9"')}</div></div></section>`;
      body += `<script>(function(){var f=document.querySelector('form[data-calc]');if(!f)return;var out=f.parentElement.querySelector('.calcout'),es=${es ? 'true' : 'false'};
function e(v){return '€'+Math.round(v).toLocaleString('en-GB');}
function rate(nights){return nights>=14?nights*10/14:(nights>=7?nights*6/7:nights);}
function calc(){var g=function(k){return Math.max(0,Number(f[k].value)||0);},D=f.dataset,ni=g('nights'),days=g('days'),h=g('house'),s=Math.min(g('singles'),Number(f.singles.max)),t=Math.min(g('tents'),Number(f.tents.max)),ppl=h+s+t,paid=rate(ni);
var rows=[[es?'Espacio de práctica y equipo':'Practice space and team',days*D.space,days+(es?' días × ':' days × ')+e(D.space)]];
if(h)rows.push([es?'Habitaciones en la casa':'Rooms in the house',Math.ceil(h/2)*D.pair*paid,Math.ceil(h/2)+(es?' habitaciones':' rooms')]);
if(s)rows.push([es?'Habitaciones individuales':'Single rooms',s*D.single*paid,s+(es?' habitaciones':' rooms')]);
if(t)rows.push([es?'Tiendas campana':'Bell tents',Math.ceil(t/2)*D.tent*paid,Math.ceil(t/2)+(es?' tiendas':' tents')]);
var sub=rows.reduce(function(a,r){return a+r[1];},0),fin=sub*1.1,fd=(f.food.checked&&ppl)?ppl*ni*D.food:0,tot=fin+fd;
out.querySelector('.crows').innerHTML=rows.map(function(r){return '<div class="crow2"><span>'+r[0]+'<small>'+r[2]+'</small></span><b>'+e(r[1])+'</b></div>';}).join('')+'<div class="crow2"><span>IVA 10%</span><b>'+e(sub*0.1)+'</b></div>'+'<div class="crow2"><span>'+(es?'A Finca La Lola':'Paid to Finca La Lola')+'</span><b>'+e(fin)+'</b></div>'+(fd?'<div class="crow2"><span>'+(es?'Comida y cena, como guía':'Lunch and dinner, a guide')+'<small>'+(es?'Se paga directamente a los cocineros':'Paid directly to our local cooks')+' · '+ppl+(es?' personas':' people')+'</small></span><b>'+e(fd)+'</b></div>':'')+(ni>=7?'<p class="cdisc">'+(es?'Precio de estancia larga en alojamiento: una semana cuesta 6 noches.':'Longer-stay prices on rooms and tents: a week costs 6 nights, two weeks cost 10.')+'</p>':'');
out.querySelector('.ctotal').innerHTML=(es?'Total aproximado ':'About ')+'<b>'+e(tot)+'</b>';
out.querySelector('.cpp').textContent=ppl?(es?'Unos '+e(tot/ppl)+' por persona, todo incluido':'About '+e(tot/ppl)+' per person, all in'):'';
out.querySelector('[data-ask]').href='/contact?about='+encodeURIComponent('Flexible retreat: '+ppl+' people, '+ni+' nights, estimate '+e(tot)+' incl. IVA');}
f.addEventListener('input',calc);f.addEventListener('change',calc);calc();})();</script>`;
    } else if (b.kind === 'event_cta') {
      const did = 'evq' + b.id;
      const kinds = es ? ['Un festival', 'Una fiesta o celebración', 'Un día especial o taller', 'Un retiro', 'Otra cosa'] : ['A festival', 'A party or celebration', 'A day event or workshop', 'A retreat', 'Something else'];
      body += `<section class="evcta"><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:780px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big" style="color:#FBF8EF"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.6;margin:0"', true)}</div>
<div class="points">${[1, 2, 3].map((i) => `<div class="pt">${T('b', 't' + i, 'class="serif"')}${T('span', 'x' + i)}</div>`).join('')}</div>
<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><button type="button" class="btn" data-evopen="${did}" style="background:#F0A33A;color:#191919;border:0;cursor:pointer;font:inherit;font-weight:700">${T('span', 'btn')}</button>${d.link ? `<a href="${esc(d.link)}" style="color:#FBF8EF;font-weight:600">${T('span', 'link_text')}</a>` : ''}</div></div>
<dialog class="evdlg" id="${did}"><form class="fform" data-evenq="1"><button type="button" class="dclose" aria-label="${es ? 'Cerrar' : 'Close'}" style="position:absolute;top:14px;right:14px">×</button><b class="serif ftitle">${T('span', 'form_title')}</b><span class="fsub">${T('span', 'form_sub')}</span>
<div class="frow2"><label>${es ? 'Nombre' : 'Name'}<input name="name" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="email"></label></div>
<div class="frow2"><label>${es ? 'Teléfono (opcional)' : 'Phone (optional)'}<input name="phone" autocomplete="tel"></label><label>${es ? 'Tipo de evento' : 'What kind of event?'}<select name="kind">${kinds.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label></div>
<div class="frow2"><label>${es ? 'Fechas que tienes en mente' : 'Dates you have in mind'}<input name="dates"></label><label>${es ? 'Cuántas personas' : 'How many people'}<input name="people" inputmode="numeric"></label></div>
<label>${es ? 'Cuéntanos tu idea' : 'Tell us about your idea'}<textarea name="message" rows="5" required></textarea></label>
<label class="consent"><input type="checkbox" name="exclusive"> <span>${es ? 'Nos interesa alquilar toda la finca en exclusiva' : 'We are interested in hiring the whole Finca exclusively'}</span></label>
<label class="consent"><input type="checkbox" name="friend"> <span>${es ? 'Hazme también Amigo de La Lola (noticias y fechas por email)' : 'Also make me a Friend of La Lola (news and dates by email)'}</span></label>
<input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button class="btn" type="submit">${es ? 'Enviar' : 'Send'}</button><p class="fmsg" aria-live="polite" style="margin:0"></p></form></dialog></section>`;
      if (!body.includes('data-evq-js')) body += EVQ_JS.replace('<script>', '<script data-evq-js>');
    } else if (b.kind === 'pillars') {
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div><div class="pillars">${[1, 2, 3, 4].map((i) => { const p = photo(b, d, 'p' + i, 'p' + i + '_label', 'pil', ''); return `<div class="pillar">${p.open}${p.label}${T('span', 'w' + i, 'class="pw serif"')}</div>${T('p', 'x' + i)}</div>`; }).join('')}</div></section>`;
    } else if (b.kind === 'activities') {
      const L = (a, f) => (es && a[f + '_es']) ? a[f + '_es'] : (a[f + '_en'] || '');
      const price = (a) => a.guide_price || (a.price_band ? (es ? 'Guía de precio: ' : 'Price guide: ') + a.price_band : (a.kind === 'city' ? (es ? 'Te ayudamos con el transporte' : 'We can help with transport') : a.kind === 'trip' ? (es ? 'Te ayudamos a organizarlo' : 'We can help arrange it') : (es ? 'Pregúntanos' : 'Ask us')));
      // City pop-ups list things to see, do and eat there: one per line in the dashboard, starting See:, Do: or Eat:.
      const highlights = (txt) => {
        const groups = [['see', es ? 'Qué ver' : 'See'], ['do', es ? 'Qué hacer' : 'Do'], ['eat', es ? 'Qué comer' : 'Eat']];
        const map = { see: 'see', ver: 'see', do: 'do', hacer: 'do', eat: 'eat', comer: 'eat' };
        const items = { see: [], do: [], eat: [] };
        String(txt || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => { const m = l.match(/^([A-Za-zÀ-ÿ]+):\s*(.+)$/); const k = m && map[m[1].toLowerCase()]; if (k) items[k].push(m[2]); else items.see.push(l); });
        const html = groups.filter(([k]) => items[k].length).map(([k, label]) => `<div class="hl"><b>${label}</b><ul>${items[k].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
        return html ? `<div class="hls">${html}</div>` : '';
      };
      const actList = d.only ? acts.filter((a) => d.only.split(',').includes(a.kind)) : acts;
      const cardsHtml = actList.map((a) => {
        let ph = actPhotos[a.id] || [];
        if (!ph.length) { const m = pickBest(media, String(a.name_en || '').toLowerCase(), used); if (m) { ph = [m.r2_key]; } }
        if (ph[0]) used.add(ph[0]);
        const img = ph[0] ? `background-image:url('/media/${encodeURI(ph[0])}')` : '';
        const facts2 = [[es ? 'Duración' : 'How long', a.duration], [es ? 'Dónde' : 'Where', a.where_at], [es ? 'Grupo' : 'Group size', a.min_people || a.max_people ? [a.min_people, a.max_people].filter(Boolean).join(' to ') + (es ? ' personas' : ' people') : ''], [es ? 'Reserva' : 'Booking', a.notice]].filter((x) => x[1]);
        return `<button type="button" class="act" data-dlg="act-${a.id}" data-kind="${esc(a.kind || '')}"><span class="photo ${ph[0] ? 'has-img' : ''}" style="aspect-ratio:4/3;border-radius:0;${img}"${recAttr('activities', a.id, String(a.name_en || '').toLowerCase())}><span class="ph-label">${esc(L(a, 'name'))}</span></span><span class="at"><b class="serif">${esc(L(a, 'name'))}</b>${L(a, 'short') ? `<span>${esc(L(a, 'short'))}</span>` : ''}<em>${esc(price(a))}</em></span></button>
<dialog id="act-${a.id}" class="actdlg"><div class="dgal"><div class="dmain photo ${ph[0] ? 'has-img' : ''}" style="${img}"><span class="ph-label">${esc(L(a, 'name'))}</span></div>${ph.length > 1 ? `<div class="dthumbs">${ph.slice(0, 6).map((k) => `<button type="button" data-src="/media/${encodeURI(k)}" style="background-image:url('/media/${encodeURI(k)}')" aria-label="${es ? 'Ver foto' : 'Show photo'}"></button>`).join('')}</div>` : ''}</div>
<div class="dtxt"><button type="button" class="dclose" aria-label="${es ? 'Cerrar' : 'Close'}">×</button><b class="serif">${esc(L(a, 'name'))}</b>${L(a, 'short') ? `<i>${esc(L(a, 'short'))}</i>` : ''}${L(a, 'description') ? `<p>${esc(L(a, 'description'))}</p>` : ''}${highlights(L(a, 'highlights'))}
<div class="dprice"><small>${a.kind === 'city' ? (es ? 'Cómo llegar' : 'Getting there') : (es ? 'Precio orientativo' : 'Guide price')}</small><strong>${esc(a.guide_price || (a.price_band ? a.price_band + (es ? ' · pregúntanos' : ' · ask us for details') : price(a)))}</strong></div>
${facts2.length ? `<dl>${facts2.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
<a class="btn" href="/contact?about=${encodeURIComponent(a.name_en)}">${es ? 'Pregunta por esto' : 'Ask about this'}</a></div></dialog>`;
      }).join('');
      body += `<section class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'intro', 'style="font-size:18px;line-height:1.55;margin:0"')}</div>${d.only ? '' : `<div class="afilter" role="group" aria-label="${es ? 'Filtrar' : 'Filter'}">${[['', es ? 'Todo' : 'All'], ['workshop', es ? 'Talleres y clases' : 'Workshops and classes'], ['treatment', es ? 'Tratamientos' : 'Treatments'], ['city', es ? 'Ciudades y cultura' : 'Cities and culture'], ['trip', es ? 'Excursiones' : 'Trips and days out'], ['food', es ? 'Comidas y noches' : 'Food and evenings']].filter(([k]) => !k || actList.some((a) => a.kind === k)).map(([k, l], i) => `<button type="button" data-k="${k}"${i === 0 ? ' class="on"' : ''}>${esc(l)}</button>`).join('')}</div>`}<div class="acts">${cardsHtml}</div>${T('p', 'note', 'style="font-size:14px;color:#4a4a42;margin:0"')}${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These come from Activities in the dashboard: names, details, prices and photos.</p>' : ''}</section>`;
    } else if (b.kind === 'friends') {
      body += `<section id="friends" class="friends"><div class="wrap split" style="align-items:start"><div style="display:flex;flex-direction:column;gap:14px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.6;margin:0"')}</div><form class="fform" data-friends="1"><span class="fbadge" aria-hidden="true"><b>10%</b>${es ? 'en 2027' : 'off 2027'}</span><b class="serif ftitle">${es ? 'Únete gratis' : 'Join for free'}</b><span class="fsub">${es ? 'Te enviamos tu código al momento.' : 'Your code arrives straight away.'}</span><div class="frow2"><label>${es ? 'Nombre' : 'First name'}<input name="name" autocomplete="given-name" placeholder="${es ? 'Tu nombre' : 'Your name'}"></label><label>Email<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label></div><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><label class="consent"><input type="checkbox" name="consent" value="1" required> <span>${T('span', 'consent')}</span></label><button class="btn fsend" type="submit">${T('span', 'btn')}</button><p class="fmsg" role="status"></p><span class="fz" aria-hidden="true"><i></i><i></i></span></form></div></section>`;
    }
  }
  if (tms.length && !spot && body) body += testimonialsHtml(tms, es, edit);
  if (!blocks.length) body = `<section class="wrap"><h1 class="serif big">${esc(page.title_en)}</h1><p>This page has not been built yet.</p></section>`;
  else if (!body && mode === 'live') body = `<section class="wrap"><h1 class="serif big">${esc(page.title_en)}</h1><p>Nothing on this page has been published yet. Press Publish on it in Edit mode to see it here.</p></section>`;
  let editBar = '';
  if (edit) {
    const { results: pl } = await env.DB.prepare("SELECT p.slug, p.title_en, (SELECT count(*) FROM blocks b WHERE b.page_slug = p.slug AND COALESCE(b.draft_json,'') <> COALESCE(b.live_json,'')) AS nd FROM pages p ORDER BY p.sort").all();
    const n = (pl.find((x) => x.slug === slug) || {}).nd || 0;
    editBar = `<div id="ebar" role="toolbar" aria-label="Edit mode"><select id="epage" aria-label="Go to page">${pl.map((x) => `<option value="${esc(x.slug)}"${x.slug === slug ? ' selected' : ''}>${esc(x.title_en)}${x.nd ? ' •' : ''}</option>`).join('')}</select><span class="eblang"><a href="/preview/${esc(slug)}?edit=1&lang=en" class="${es ? '' : 'on'}">EN</a><a href="/preview/${esc(slug)}?edit=1&lang=es" class="${es ? 'on' : ''}">ES</a></span><button type="button" id="epub" data-n="${n}">Publish</button><button type="button" id="epuball" data-p="${pl.filter((x) => x.nd).length}" title="Publish the drafts on every page">All pages</button></div>`;
  }
  // The map's own page is the menu and the map, with nothing below it.
  const full = kinds.has('finca_map');
  const menu = MENU.map(([t, h]) => `<a href="${h}">${esc(es ? MENU_ES[t] : t)}</a>`).join('');
  const topMenu = MENU.map(([t, h]) => `<span class="mitem"><a href="${h}">${esc(es ? MENU_ES[t] : t)}</a>${SUB[h] ? `<span class="msub">${SUB[h].map(([n, u, ne]) => `<a href="${u}">${esc(es ? ne : n)}</a>`).join('')}</span>` : ''}</span>`).join('');
  return `<!doctype html><html lang="${es ? 'es' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${UNLISTED.includes(slug) ? '<meta name="robots" content="noindex,nofollow">' : ''}<title>${esc(page.title_en)} · Finca La Lola</title><link rel="icon" href="/favicon.png">${FONTS}<style>${SITE_CSS}${edit ? EDIT_CSS : ''}${kinds.has('land_map') || full ? MAP_CSS : ''}</style></head><body${full ? ' class="mapfull"' : ''} data-slug="${esc(slug)}" data-lang="${es ? 'es' : 'en'}">
${edit ? editBar : ''}<header class="site"><a class="logo" href="/"><span>Finca La Lola</span></a><nav>${topMenu}</nav>${edit ? '<div style="width:450px" aria-hidden="true"></div>' : `<div style="display:flex;align-items:center;gap:14px"><span style="font-size:14px;color:#4a4a42"><b style="color:#191919">${es ? 'ES' : 'EN'}</b></span><a class="btn" href="/stay" style="padding:12px 20px;font-size:15px">${es ? 'Reservar' : 'Book a stay'}</a></div>`}</header>
${body}
${full ? '' : `<footer class="site"><div class="band1"></div><div class="cols"><div class="fcol"><span class="serif" style="font-size:30px;line-height:1.15;color:#FBF8EF;margin-bottom:6px">Finca La Lola</span><span>Venta Aguas Malas, A-7200<br>29315 Archidona, Málaga</span><a href="mailto:info@fincalalola.com">info@fincalalola.com</a></div><div class="fcol"><b>${es ? 'Explora' : 'Explore'}</b>${menu}<a href="/host">${es ? 'Organiza tu retiro' : 'Run your retreat here'}</a><a href="/adentra">Adentra</a></div><div class="fcol"><b>${es ? 'Amigos de La Lola' : 'Friends of La Lola'}</b><span>${es ? 'Noticias, fechas y un 10% de descuento en tus reservas de 2027.' : 'News, dates and 10% off your 2027 bookings.'}</span><a class="fbtn" href="/#friends">${es ? 'Hazte Amigo' : 'Become a Friend'}</a></div></div><div class="fbase"><span>© Osiris Retreats S.L.</span><a href="/privacy">${es ? 'Privacidad' : 'Privacy'}</a><a href="/terms">${es ? 'Condiciones de reserva' : 'Booking terms'}</a></div></footer>`}
${!edit && kinds.has('friends') ? FRIENDS_JS : ''}
${kinds.has('activities') || kinds.has('calendar') ? ACTS_JS : ''}
${!edit ? TAG_JS : ''}${mode === 'live' && !liveView ? COUNT_JS : ''}
${!edit && body.includes('data-film=') ? FILM_JS : ''}${!edit && body.includes('data-yt=') ? VIDEO_JS : ''}${!edit && body.includes('class="gph"') ? GALLERY_JS : ''}${!edit && body.includes('data-copy') ? WORDS_JS : ''}
${!edit && kinds.has('contact_form') ? ENQ_JS : ''}
${liveView ? `<div class="lvbar" style="position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:80;width:max-content;max-width:94vw;background:#3B4E3E;color:#F1EFDC;font:600 14px Figtree,sans-serif;padding:10px 12px 10px 18px;border-radius:999px;box-shadow:0 10px 30px rgba(25,25,25,.28);display:flex;gap:14px;align-items:center">Published version: what visitors will see <a href="/admin/website?page=${esc(slug)}" style="color:#191919;background:#F0A33A;text-decoration:none;border-radius:999px;padding:7px 14px">Edit this page</a><a href="/admin" style="color:#F1EFDC">La Casera</a></div><script>document.querySelectorAll('a[href^="/"]').forEach(function(a){var h=a.getAttribute('href');if(/^[/](live|admin|media|preview|cdn-cgi)/.test(h))return;var u=new URL(h,location.origin);var s=u.pathname.replace(/^[/]+|[/]+$/g,'')||'home';a.setAttribute('href','/live/'+s+u.search+u.hash);});</script>` : ''}
${edit ? QUICK_UPLOAD_JS + '<div id="toast"></div><div id="picker"><div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Choose a photo</b><button data-close="1" style="font:inherit;border:0;background:none;font-size:22px;cursor:pointer">×</button></div><div style="display:flex;gap:10px;margin-top:10px;align-items:center;flex-wrap:wrap"><input id="psearch" type="search" placeholder="Search photos: pool, Domo, food…" style="font:inherit;flex:1 1 260px;padding:10px 12px;border:1px solid #cfc8a6;border-radius:8px"><label class="pup">Upload new<input id="pfile" type="file" accept="image/*" multiple hidden></label></div><p id="pupmsg" style="margin:8px 0 0;font-size:14px;color:#3B4E3E"></p><div class="grid"></div><p style="font-size:13px;color:#4a4a42;margin:12px 0 0">Photos matching this spot\'s tags come first (green edge). Upload new ones here: they are made web-sized, tagged for this spot and described automatically.</p></div></div>' + editScript() : ''}
</body></html>`;
}
