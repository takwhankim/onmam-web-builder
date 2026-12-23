'use strict';
window.renderVideoDetail=(item,feed)=>{
const E=(t,x,c)=>{let n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n},A=(t,h,c)=>{let a=E('a',t,c);a.href=h;return a},B=t=>{let b=E('button',t,'detail-action');b.type='button';return b};
const f=item.fields||{},get=k=>f[k]||'[내용 필요]',youtube=f.media_source==='youtube',other=feed.filter(r=>r.category==='media'&&r.id!==item.id),related=other.filter(r=>r.fields?.media_category===f.media_category),n=Number(f.media_seconds||0),time=n?Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' (합성)':'[내용 필요]',date=t=>t?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(new Date(t)):'[내용 필요]';
const ad=i=>{let n=E('div',undefined,'dynamic-ad');n.dataset.adSlot=String(i);n.append(E('span','광고 자리 · 비활성'),E('b','독립 가치·권리 검토 전 미판매·미노출'));return n};
for(let main of document.querySelectorAll('.local-wide main,.local-compact main')){
 main.replaceChildren();main.classList.add('dynamic-detail','video-detail-live');main.append(E('p','로컬 합성 소개. 실제 영상 재생·외부 연결·다운로드·재업로드·광고 판매·결제 없음.','local-detail-note'));
 let crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A('보고듣기','../video.html'),E('span','› '+get('media_category')));main.append(crumb);
 let grid=E('section',undefined,'dynamic-grid'),article=E('article',undefined,'dynamic-article');article.dataset.itemId=item.id;
 let player=E('section',undefined,'video-player-placeholder');player.dataset.playerPlaceholder='1';player.setAttribute('role','region');player.setAttribute('aria-label',youtube?'YouTube 공식 플레이어 자리':'온맘 자체 플레이어 자리');player.append(E('b',youtube?'YouTube 공식 플레이어 자리':'온맘 자체 플레이어 자리'),E('p','[내용 필요] 실제 영상 미연결 · 합성 검수'));article.append(player);
 article.append(E('span',get('media_category')+' · '+(youtube?'YouTube 소개':'온맘 자체 영상 자리')+' · '+get('media_format'),'dynamic-tag'),E('h1',item.title),E('p',item.summary,'dynamic-sub'));
 let meta=E('p','재생 시간 '+time+' · 업로드 '+get('media_uploaded')+' (합성) · 온맘 소개 '+date(item.created),'video-detail-meta');article.append(meta);
 let channel=E('section',undefined,'video-channel');channel.append(E('div','[내용 필요] 출처 채널 이미지','video-channel-image'));let info=E('div');info.append(E('strong',youtube?'출처 채널 '+get('media_channel'):'온맘 자체 영상 · 합성 권리 검수'),E('p',youtube?'YouTube 공식 원본 URL: '+get('youtube_url'):'[내용 필요] 실제 자체 영상 파일'),E('p',youtube?'채널 주소: '+get('media_channel_url'):'실제 파일 업로드 및 배포 없음.'));channel.append(info);if(youtube){let c=B('채널 바로가기 안내'),y=B('YouTube에서 보기 안내');c.dataset.localAction='external-unavailable';y.dataset.localAction='external-unavailable';channel.append(c,y)}article.append(channel,E('h2','온맘 소개글'),E('p',get('media_editor')+' · 온맘 에디터','video-detail-meta'),E('p',item.body||'[내용 필요] 소개글','dynamic-body'));
 article.append(E('p',youtube?'실제 운영은 공식 YouTube 플레이어를 그대로 사용하고 채널 원본·권리를 표시합니다. 다운로드·재업로드·플레이어 내부 광고·유료 시청 제한 없음. 영상 권리는 해당 출처의 권리 확인 후 적용합니다.':'온맘 직접 제작 영상만 별도 권리 검수 후 게시 예정. 파일·재생·다운로드 정책은 [내용 필요]. 실제 파일 없음.','dynamic-rights'));
 let acts=E('div',undefined,'dynamic-actions');acts.append(B('링크 복사'),A('보고듣기 목록으로','../video.html','detail-action'));article.append(acts);
 let aside=E('aside',undefined,'dynamic-aside');aside.append(ad(2),E('h2','많이 본 소개 영상'));for(let r of [...other].sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,5))aside.append(A(r.title,'video.html?id='+r.id));if(!other.length)aside.append(E('p','다른 영상 없음','dynamic-rights'));grid.append(article,aside);main.append(grid);
 let rel=E('section',undefined,'video-related');rel.append(E('h2','관련 영상'));for(let r of [...related,...other.filter(x=>!related.includes(x))].slice(0,4)){let a=A('', 'video.html?id='+r.id,'video-related-row');a.append(E('div','[내용 필요] 썸네일','video-related-thumb'),E('div',r.title));rel.append(a)}if(!other.length)rel.append(E('p','관련 자료 없음'));main.append(rel,ad(1));
}
fetch('/api/public/news-view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id})}).catch(()=>{});
};
