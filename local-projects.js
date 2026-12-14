/* Local project workflows. None of these functions sends user input across the network. */
(function (root, factory) {
  const tools = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = tools;
  root.LocalProjects = tools;
})(typeof window === 'undefined' ? globalThis : window, function (root) {
  'use strict';
  const E = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k,v] of Object.entries(attrs || {})) {
      if (k === 'text') el.textContent = v;
      else if (k === 'click') el.addEventListener('click', v);
      else el.setAttribute(k, v);
    }
    el.append(...kids);
    return el;
  };
  const button = (id, text, click) => E('button', { id, type:'button', text, click });
  const row = (...items) => E('div', {class:'dtrow lp-row'}, ...items);
  const info = (text) => E('p', {class:'muted lp-note',text});
  const status = (id) => E('p', {id, role:'status',class:'muted lp-note'});
  const label = (text, el) => E('label',{class:'lp-label'}, E('span',{text}), el);
  const area = (id, text, rows) => E('textarea',{id,class:'dt',dir:'ltr',rows,'aria-label':text,spellcheck:'false'});
  const inpFile = (id, accept, name, multiple) => E('input',Object.assign({id,type:'file',accept,'aria-label':name},multiple?{multiple:''}:{}));
  const htmlEscape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function download(name, bytes, type) {
    const a = E('a',{download:name,href:URL.createObjectURL(new Blob([bytes],{type}))});
    document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  async function copy(input) {
    try { await navigator.clipboard.writeText(input.value); return true; }
    catch (_) { input.focus(); input.select(); return document.execCommand('copy'); }
  }
  const strings = {
    en: ['README starter','Insert selected sections','Open Markdown file','Copy Markdown','Save README.md','Replace the current Markdown?','Copied','Could not copy. The source is selected.','Preview limit: 100,000 characters.','Preview (GitHub-inspired; remote images are not loaded)','Select at least one section.','Project name','About','Installation','Usage','Configuration','Tests','Contributing','License', 'Batch export','Open diagram files (.mmd or .mermaid)','Save SVGs as ZIP','Download diagram source','Up to 12 files, 32 KB each. Individual failures are listed. No diagrams are uploaded.','Rendering…','Done','No file selected.','File too large or empty.','Open diagram source','Preview ready','Export next runs (.ics)','Calendar export contains up to 20 fixed future dates in your current time zone, not job monitoring or alerts.','No runs to export.','Cron run','Static page studio','Edit offline HTML and CSS, preview without scripts or network, then save the sources. This is not a hosted IDE or deploy service.','HTML source','CSS source','Refresh local preview','Download source ZIP','Preview','Enter up to 100,000 characters per file.','Local Git review','Review a Git log saved as a text file, or compare a base and two edited versions. No live repository access, branching or commits.','Commit log','Filter by hash, author or subject','Open Git log','Base version','Left version','Right version','Merge text','Save merged text','Both sides make different overlapping changes. Conflict markers need manual review.','Merged without conflicts.','No matching commits.','Paste Git log output or open an exported log.','Choose a local file','Download .mmd','Diagram ZIP','Starter replaces the current input. If it is not empty, you will be asked first.','Some diagrams could not render. Download includes successes only.'],
    ar: ['قالب README','أدرج الأقسام المختارة','افتح ملف ماركداون','انسخ ماركداون','احفظ README.md','تستبدل نص ماركداون الحالي؟','تم النسخ','تعذّر النسخ. تم تحديد النص.','حد المعاينة: ١٠٠ ألف حرف.','المعاينة (قريبة من GitHub، بدون تحميل صور خارجية)','اختار قسم واحد على الأقل.','اسم المشروع','عن المشروع','التثبيت','الاستخدام','الإعدادات','الاختبارات','المساهمة','الترخيص','تصدير مجموعة مخططات','افتح ملفات مخططات (.mmd أو .mermaid)','احفظ صور SVG في ZIP','نزّل مصدر المخطط','لحد ١٢ ملف، ٣٢ كيلوبايت لكل ملف. بنعرض أخطاء كل ملف. مفيش ملفات بتترفع.','جاري الرسم…','تم','مفيش ملف مختار.','الملف كبير أو فاضي.','افتح مصدر المخطط','المعاينة جاهزة','صدّر المواعيد (.ics)','التصدير فيه لحد ٢٠ موعد ثابت حسب توقيت جهازك. مش مراقبة للمهام ومش تنبيهات.','مفيش مواعيد للتصدير.','موعد تشغيل','محرّر صفحات محلي','عدّل HTML وCSS من غير إنترنت، وعاين من غير تشغيل أكواد أو اتصال بالشبكة، ونزّل الملفات. مش بيئة استضافة أو نشر.','مصدر HTML','مصدر CSS','حدّث المعاينة','نزّل ملفات المصدر ZIP','المعاينة','الحد ١٠٠ ألف حرف لكل ملف.','مراجعة Git محليًا','راجع سجل Git محفوظ كنص، أو قارن النسخة الأصلية بنسختين اتعدلوا. مفيش اتصال بالمستودع أو إنشاء فروع أو تثبيت تغييرات.','سجل التغييرات','فلتر بالمعرّف أو المؤلف أو العنوان','افتح سجل Git','النسخة الأصلية','النسخة الأولى','النسخة التانية','ادمج النص','احفظ النص المدمج','التغييرات متعارضة. راجع علامات التعارض وعدّلها بنفسك.','الدمج تم من غير تعارض.','مفيش تغييرات مطابقة.','الصق ناتج سجل Git أو افتح ملف سجل.','اختار ملف محلي','نزّل .mmd','ملف المخططات ZIP','القالب بيستبدل النص الحالي. لو فيه نص هنسألك الأول.','فيه مخططات ما اترسمتش. التنزيل فيه المخططات الناجحة بس.'],
    fr: ["Modèle README", "Insérer les sections choisies", "Ouvrir un fichier Markdown", "Copier le Markdown", "Enregistrer README.md", "Remplacer le Markdown actuel ?", "Copié", "Copie impossible. Le texte est sélectionné.", "Limite : 100 000 caractères.", "Aperçu inspiré de GitHub, sans charger les images distantes", "Choisissez au moins une section.", "Nom du projet", "Présentation", "Installation", "Utilisation", "Configuration", "Tests", "Contributions", "Licence", "Export groupé", "Ouvrir les diagrammes (.mmd ou .mermaid)", "Enregistrer les SVG en ZIP", "Télécharger le diagramme source", "12 fichiers maximum de 32 Ko chacun. Les erreurs sont listées. Aucun envoi.", "Rendu…", "Terminé", "Aucun fichier choisi.", "Fichier vide ou trop grand.", "Ouvrir le diagramme source", "Aperçu prêt", "Exporter les prochaines dates (.ics)", "Jusqu’à 20 dates fixes dans votre fuseau horaire, sans surveillance ni alerte.", "Aucune date à exporter.", "Exécution cron", "Atelier de pages statiques", "Modifiez le HTML et le CSS hors ligne, prévisualisez sans scripts ni réseau, puis enregistrez. Aucun hébergement ni déploiement.", "Source HTML", "Source CSS", "Actualiser l’aperçu local", "Télécharger les sources en ZIP", "Aperçu", "100 000 caractères par fichier au maximum.", "Revue Git locale", "Consultez un journal Git exporté ou fusionnez une base et deux versions modifiées. Aucun dépôt distant, branche ou commit.", "Journal des commits", "Filtrer par identifiant, auteur ou sujet", "Ouvrir le journal Git", "Version de base", "Version gauche", "Version droite", "Fusionner le texte", "Enregistrer le texte fusionné", "Des modifications se chevauchent. Résolvez les conflits manuellement.", "Fusion sans conflit.", "Aucun commit correspondant.", "Collez la sortie de git log ou ouvrez un journal exporté.", "Choisir un fichier local", "Télécharger .mmd", "ZIP des diagrammes", "Le modèle remplace le texte. Une confirmation est demandée si le texte n’est pas vide.", "Certains diagrammes ont échoué. Le ZIP contient uniquement les réussites."],
    de: ["README-Vorlage", "Ausgewählte Abschnitte einfügen", "Markdown-Datei öffnen", "Markdown kopieren", "README.md speichern", "Aktuellen Markdown-Text ersetzen?", "Kopiert", "Kopieren fehlgeschlagen. Der Text ist markiert.", "Vorschaulimit: 100.000 Zeichen.", "Vorschau ähnlich GitHub, ohne externe Bilder", "Mindestens einen Abschnitt auswählen.", "Projektname", "Über das Projekt", "Installation", "Verwendung", "Konfiguration", "Tests", "Mitwirken", "Lizenz", "Stapelexport", "Diagrammdateien öffnen (.mmd oder .mermaid)", "SVG-Dateien als ZIP speichern", "Diagrammquelle herunterladen", "Bis zu 12 Dateien à 32 KB. Fehler werden pro Datei angezeigt. Kein Upload.", "Wird gerendert…", "Fertig", "Keine Datei ausgewählt.", "Datei fehlt oder ist zu groß.", "Diagrammquelle öffnen", "Vorschau bereit", "Nächste Termine exportieren (.ics)", "Bis zu 20 feste Termine in Ihrer Zeitzone. Keine Überwachung oder Alarme.", "Keine Termine zum Exportieren.", "Cron-Ausführung", "Statisches Seitenstudio", "HTML und CSS offline bearbeiten, ohne Skripts oder Netzwerk ansehen und speichern. Kein Hosting oder Deployment.", "HTML-Quelle", "CSS-Quelle", "Lokale Vorschau aktualisieren", "Quellen als ZIP herunterladen", "Vorschau", "Bis zu 100.000 Zeichen pro Datei.", "Lokale Git-Prüfung", "Ein exportiertes Git-Protokoll prüfen oder Basis und zwei bearbeitete Fassungen zusammenführen. Kein Repository-Zugriff, keine Branches oder Commits.", "Commit-Protokoll", "Nach Hash, Autor oder Betreff filtern", "Git-Protokoll öffnen", "Basisversion", "Linke Version", "Rechte Version", "Text zusammenführen", "Zusammengeführten Text speichern", "Änderungen überschneiden sich. Konfliktmarkierungen manuell prüfen.", "Ohne Konflikte zusammengeführt.", "Keine passenden Commits.", "Ausgabe von git log einfügen oder exportiertes Protokoll öffnen.", "Lokale Datei auswählen", ".mmd herunterladen", "Diagramm-ZIP", "Die Vorlage ersetzt den Text. Vor dem Ersetzen vorhandenen Textes wird nachgefragt.", "Einige Diagramme sind fehlgeschlagen. Das ZIP enthält nur erfolgreiche Dateien."],
    zh: ["README 模板", "插入所选章节", "打开 Markdown 文件", "复制 Markdown", "保存 README.md", "替换当前 Markdown 吗？", "已复制", "无法复制，已选中原文。", "预览上限：100,000 字符。", "预览（类似 GitHub，不加载外部图片）", "请至少选择一个章节。", "项目名称", "简介", "安装", "用法", "配置", "测试", "贡献", "许可证", "批量导出", "打开图表文件（.mmd 或 .mermaid）", "将 SVG 保存为 ZIP", "下载图表源码", "最多 12 个文件，每个 32 KB。逐个显示错误，不上传文件。", "正在生成…", "完成", "未选择文件。", "文件为空或过大。", "打开图表源码", "预览就绪", "导出接下来的时间（.ics）", "最多导出当前时区的 20 个固定时间点，不监控任务或发送提醒。", "没有可导出的时间。", "Cron 运行", "静态页面工作室", "离线编辑 HTML 和 CSS，无脚本、无联网预览并保存源码。不提供托管和部署。", "HTML 源码", "CSS 源码", "刷新本地预览", "下载源码 ZIP", "预览", "每个文件最多 100,000 字符。", "本地 Git 审查", "查看已导出的 Git 日志，或将基础版本与两个修改版本合并。不访问仓库、不创建分支或提交。", "提交日志", "按哈希、作者或主题筛选", "打开 Git 日志", "基础版本", "左侧版本", "右侧版本", "合并文本", "保存合并结果", "修改存在冲突，请手动检查冲突标记。", "合并成功，无冲突。", "没有匹配的提交。", "粘贴 git log 输出，或打开导出的日志。", "选择本地文件", "下载 .mmd", "图表 ZIP", "模板会替换当前内容。若已有内容，将先征求确认。", "部分图表生成失败，下载包仅包含成功项目。"],
    hi: ["README टेम्पलेट", "चुने हुए भाग जोड़ें", "Markdown फ़ाइल खोलें", "Markdown कॉपी करें", "README.md सहेजें", "मौजूदा Markdown बदलें?", "कॉपी हो गया", "कॉपी नहीं हुई। स्रोत चुन लिया गया है।", "प्रीव्यू सीमा: 1,00,000 अक्षर।", "प्रीव्यू (GitHub जैसा, बाहरी चित्र लोड नहीं होते)", "कम से कम एक भाग चुनें।", "प्रोजेक्ट का नाम", "परिचय", "इंस्टॉलेशन", "इस्तेमाल", "कॉन्फ़िगरेशन", "टेस्ट", "योगदान", "लाइसेंस", "बैच एक्सपोर्ट", "डायग्राम फ़ाइलें खोलें (.mmd या .mermaid)", "SVG को ZIP में सहेजें", "डायग्राम का स्रोत डाउनलोड करें", "अधिकतम 12 फ़ाइलें, हर एक 32 KB। हर फ़ाइल की त्रुटि दिखती है। कोई अपलोड नहीं।", "डायग्राम बन रहा है…", "पूरा हुआ", "कोई फ़ाइल नहीं चुनी गई।", "फ़ाइल खाली है या बहुत बड़ी है।", "डायग्राम का स्रोत खोलें", "प्रीव्यू तैयार है", "अगले समय एक्सपोर्ट करें (.ics)", "आपके समय क्षेत्र के अधिकतम 20 तय समय। निगरानी या अलर्ट नहीं।", "एक्सपोर्ट करने के लिए कोई समय नहीं है।", "Cron का समय", "स्थिर पेज स्टूडियो", "HTML और CSS ऑफ़लाइन संपादित करें, बिना स्क्रिप्ट और नेटवर्क के प्रीव्यू देखें और सहेजें। होस्टिंग या डिप्लॉय नहीं।", "HTML स्रोत", "CSS स्रोत", "स्थानीय प्रीव्यू रीफ़्रेश करें", "स्रोत ZIP डाउनलोड करें", "प्रीव्यू", "हर फ़ाइल में अधिकतम 1,00,000 अक्षर।", "स्थानीय Git समीक्षा", "एक्सपोर्ट किया Git लॉग देखें या आधार और दो बदले संस्करण मर्ज करें। रिपॉज़िटरी तक पहुँच, ब्रांच या कमिट नहीं।", "कमिट लॉग", "हैश, लेखक या विषय से फ़िल्टर करें", "Git लॉग खोलें", "आधार संस्करण", "बायाँ संस्करण", "दायाँ संस्करण", "टेक्स्ट मर्ज करें", "मर्ज किया टेक्स्ट सहेजें", "बदलाव टकरा रहे हैं। टकराव के चिह्न जाँचें।", "बिना टकराव के मर्ज हुआ।", "कोई कमिट नहीं मिला।", "git log का आउटपुट चिपकाएँ या एक्सपोर्ट किया लॉग खोलें।", "स्थानीय फ़ाइल चुनें", ".mmd डाउनलोड करें", "डायग्राम ZIP", "टेम्पलेट मौजूदा टेक्स्ट बदलेगा। टेक्स्ट होने पर पहले पुष्टि माँगी जाएगी।", "कुछ डायग्राम नहीं बने। डाउनलोड में सिर्फ़ सफल फ़ाइलें हैं।"],
    ko: ["README 템플릿", "선택한 항목 넣기", "Markdown 파일 열기", "Markdown 복사", "README.md 저장", "현재 Markdown을 바꿀까요?", "복사 완료", "복사하지 못했습니다. 원문을 선택했습니다.", "미리보기 한도: 100,000자.", "미리보기 (GitHub와 유사하며 외부 이미지는 불러오지 않음)", "항목을 하나 이상 선택하세요.", "프로젝트 이름", "소개", "설치", "사용법", "설정", "테스트", "기여하기", "라이선스", "일괄 내보내기", "다이어그램 파일 열기 (.mmd 또는 .mermaid)", "SVG를 ZIP으로 저장", "다이어그램 원본 내려받기", "파일은 최대 12개, 각각 32KB까지. 오류는 파일별로 표시하며 파일을 업로드하지 않습니다.", "그리는 중…", "완료", "선택한 파일이 없습니다.", "파일이 비어 있거나 너무 큽니다.", "다이어그램 원본 열기", "미리보기 준비됨", "다음 실행 일정 내보내기 (.ics)", "현재 시간대의 고정 일정 최대 20개입니다. 작업 감시나 알림은 제공하지 않습니다.", "내보낼 일정이 없습니다.", "Cron 실행", "정적 페이지 스튜디오", "오프라인에서 HTML과 CSS를 편집하고 스크립트나 네트워크 없이 미리 본 뒤 저장합니다. 호스팅이나 배포는 하지 않습니다.", "HTML 소스", "CSS 소스", "로컬 미리보기 새로 고침", "소스 ZIP 내려받기", "미리보기", "파일당 최대 100,000자.", "로컬 Git 검토", "내보낸 Git 로그를 검토하거나 원본과 두 편집본을 병합합니다. 저장소에 접속하거나 브랜치나 커밋을 만들지 않습니다.", "커밋 로그", "해시, 작성자 또는 제목으로 필터링", "Git 로그 열기", "원본", "왼쪽 버전", "오른쪽 버전", "텍스트 병합", "병합 결과 저장", "변경 사항이 충돌합니다. 충돌 표시를 직접 검토하세요.", "충돌 없이 병합되었습니다.", "해당하는 커밋이 없습니다.", "git log의 결과를 붙여 넣거나 내보낸 로그를 여세요.", "로컬 파일 선택", ".mmd 내려받기", "다이어그램 ZIP", "템플릿이 현재 내용을 바꿉니다. 내용이 있으면 먼저 확인합니다.", "일부 다이어그램을 만들지 못했습니다. 성공한 파일만 내려받습니다."],
  };
  const tr = lang => strings[lang] || strings.en;
  const starterSections = [
    ['About','Explain what the project does and who it is for.'],
    ['Installation','List prerequisites, then show how to install and set up the project.'],
    ['Usage','Show the shortest working example. State the expected output.'],
    ['Configuration','List supported options and example values. Do not include secrets.'],
    ['Tests','Explain how to run the tests and what they cover.'],
    ['Contributing','Explain how to report issues and send changes.'],
    ['License','Name the license and link to the license file.']
  ];
  const arPrompts=['اشرح المشروع بيعمل إيه ومين ممكن يستفيد منه.','اكتب المتطلبات وطريقة التثبيت والإعداد.','اعرض مثال بسيط وشغّال واكتب النتيجة المتوقعة.','اكتب الخيارات وأمثلة للقيم، من غير كلمات سر أو مفاتيح.','اشرح تشغّل الاختبارات إزاي وهي بتختبر إيه.','اشرح طريقة الإبلاغ عن المشاكل وإرسال التعديلات.','اكتب اسم الترخيص وحط رابط ملف الترخيص.'];
  function readmeStarter(name, picked, lang) {
    const title = String(name || '').trim().replace(/\s+/g,' ').slice(0,100).replace(/[\\`*_[\]<>#!]/g,'\\$&') || tr(lang)[11];
    return '# '+title+'\n\n'+starterSections.flatMap(([head,hint],i)=>picked.includes(i)?['## '+(lang==='ar'?strings.ar[12+i]:head)+'\n\n'+(lang==='ar'?arPrompts[i]:hint)+'\n']:[]).join('\n');
  }
  let markdown;
  function renderMarkdown(s) {
    if (!markdown) {
      markdown = root.markdownit({html:false, linkify:false, highlight:(code,language)=>{
        const lang = /^[\w+-]{1,25}$/.test(language) && language.toLowerCase();
        if (!lang || code.length > 24000 || !root.hljs.getLanguage(lang)) return '';
        try { return root.hljs.highlight(code,{language:lang,ignoreIllegals:true}).value; } catch (_) { return ''; }
      }});
      // Referenced pictures are intentionally rendered as their label, without data or network loads.
      markdown.renderer.rules.image = (ts,i) => htmlEscape(ts[i].content || '');
      markdown.renderer.rules.link_open = (ts,i,opts,env,self) => {
        ts[i].attrSet('rel','noopener noreferrer'); ts[i].attrSet('target','_blank');
        return self.renderToken(ts,i,opts);
      };
    }
    return markdown.render(s);
  }
  function readmeUI(lang,input,output) {
    const t = tr(lang), p = status('lp-md-status'), form = E('details',{class:'lp-box'}), bar = E('div',{class:'lp-choices'});
    form.append(E('summary',{text:t[0]}),info(t[59]));
    const title = E('input',{class:'dt',type:'text',id:'lp-md-title',maxlength:'100',dir:'auto'});
    const checks = starterSections.map((_,i)=> E('input',{type:'checkbox',checked:'',value:i}));
    checks.forEach((c,i)=>bar.append(E('label',{},c, E('span',{text:t[12+i]}))));
    form.append(label(t[11],title),bar,row(button('lp-md-starter',t[1],()=>{
      const picked = checks.flatMap((c,i)=>c.checked?[i]:[]);
      if (!picked.length) { p.textContent=t[10]; return; }
      if (input.value.trim() && !confirm(t[5])) return;
      input.value=readmeStarter(title.value,picked,lang); ++gen; redraw(); input.focus(); input.setSelectionRange(0,0); input.scrollTop=0;
    })));
    const file=inpFile('lp-md-file','.md,.markdown,.txt',t[2]);
    let gen=0, timer;
    function redraw(){
      p.textContent = input.value.length > 100000 ? t[8] : '';
      output.innerHTML = input.value.length > 100000 ? '' : renderMarkdown(input.value);
    }
    input.addEventListener('input',()=>{++gen;clearTimeout(timer);timer=setTimeout(redraw,125);});
    file.addEventListener('change',async()=>{
      const f=file.files[0], seq=++gen; file.value=''; if (!f) return;
      if (f.size > 400000 || !f.size) {p.textContent=t[27];return;}
      if (input.value.trim() && !confirm(t[5])) return;
      try {const s=await f.text();if(seq!==gen)return; input.value=s;redraw();} catch (_) {p.textContent=t[27];}
    });
    return [form, label(t[2],file), input, row(button('lp-md-copy',t[3],async()=>{p.textContent=await copy(input)?t[6]:t[7];}),button('lp-md-save',t[4],()=>download('README.md',input.value,'text/markdown;charset=utf-8'))),p,E('h3',{text:t[9]}),output];
  }
  function icsDate(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');}
  function icsCalendar(runs, expression, summary, now){
    if(!runs.length || !/^[\w*?,/\s-]{1,120}$/.test(expression)) throw Error('No schedule');
    const esc = s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
    const dt = icsDate(now), stamp = runs.map(d=>icsDate(d));
    const fold = line=>{
      let result='', width=0; const encoder=new TextEncoder();
      for(const ch of line){const size=encoder.encode(ch).length;if(width+size>75){result+='\r\n ';width=1;}result+=ch;width+=size;}
      return result;
    };
    let hash=2166136261; for(const c of expression.trim()) hash=Math.imul(hash^c.charCodeAt(0),16777619);
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DevTools//Local Cron Export//EN','CALSCALE:GREGORIAN',...stamp.flatMap(s=>[
      'BEGIN:VEVENT','UID:cron-'+s+'-'+(hash>>>0).toString(16)+'@devtools.local','DTSTAMP:'+dt,'DTSTART:'+s,
      'SUMMARY:'+esc(summary),'DESCRIPTION:'+esc(expression.trim()),'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
  }
  function utcMinute(value){
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(value))return NaN;
    const ms=Date.parse(value);
    return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,16)+'Z'===value?ms:NaN;
  }
  function cronReview(expression,start,end,grace,log,now,matcher){
    const first=utcMinute(start),last=utcMinute(end),min=60000, day=1440*min;
    if(!Number.isFinite(first)||!Number.isFinite(last)||first>=last||last-first>7*day||last>now)return {error:'window'};
    if(!Number.isInteger(grace)||grace<0||grace>1440)return {error:'grace'};
    const compiled=expression.length<=120?matcher(expression,true):{ok:false};if(!compiled.ok)return {error:'cron'};
    if(log.length>320000)return {error:'size'};
    const reports=new Map(), rows=[];
    for(const [i,line] of log.split(/\r?\n/).entries()){
      if(!line.trim())continue;
      const m=/^(\S+)\s+(ok|failed)$/.exec(line.trim()), at=m&&utcMinute(m[1]);
      if(!m||!Number.isFinite(at)||at<first||at>=last||!compiled.test(new Date(at))||reports.has(at))return {error:'line',line:i+1};
      reports.set(at,m[2]);
    }
    const counts={ok:0,failed:0,missing:0,pending:0};
    for(let at=first;at<last;at+=min){
      if(!compiled.test(new Date(at)))continue;
      const state=reports.get(at)||(now>=at+grace*min?'missing':'pending');
      counts[state]++;rows.push({at:new Date(at).toISOString().slice(0,16)+'Z',state});
    }
    return {rows,counts};
  }
  function cronReviewUI(lang,input,matcher){
    const ar=lang==='ar', s=ar?[
      'راجع سجل تشغيل المهام','مراجعة محلية لمهمة جدولها بتوقيت UTC فقط. اكتب وقت التشغيل المجدول، مش وقت بداية التنفيذ. النتيجة حسب السجل اللي دخلته؛ مفيش مراقبة أو تنبيهات.',
      'البداية UTC (تشمل)','النهاية UTC (لا تشمل)','مهلة ظهور السجل بالدقائق','سجل التشغيل','راجع السجل','نزّل التقرير CSV','ناجح','فشل','مفيش سجل','لسه في المهلة',
      'اكتب مدة ماضية صحيحة لحد ٧ أيام، بالصيغة المعروضة.','المهلة لازم تكون رقم صحيح من ٠ إلى ١٤٤٠.','اكتب تعبير Cron صحيح في خانة الأداة فوق.','السجل أكبر من الحد.','راجع السطر رقم','الصيغة: وقت UTC مجدول وحالة ok أو failed. سطر واحد لكل وقت في المدة.','مفيش تشغيل مجدول في المدة دي.','عرض أول ١٠٠ تشغيل. التقرير فيه كل النتائج.'
    ]:[
      'Check a job run log','Local review for a job scheduled in UTC only. Use scheduled times, not actual start times. Results depend on the pasted log; no monitoring or alerts.',
      'Start UTC (inclusive)','End UTC (exclusive)','Log grace period in minutes','Execution log','Check run log','Download report CSV','Succeeded','Failed','Not in the log','Still within grace',
      'Enter a valid past window up to 7 days in the format shown.','Enter a whole grace period from 0 to 1440 minutes.','Enter a valid cron expression in the main tool above.','The log exceeds the input limit.','Check line','Format: scheduled UTC minute and ok or failed. One row per expected run in the window.','No runs scheduled in this window.','Showing the first 100 runs. The download contains all results.'
    ];
    const stamp='2026-01-01T09:00Z', start=E('input',{id:'lp-cron-log-start',type:'text',maxlength:'17',placeholder:stamp,dir:'ltr'}), end=E('input',{id:'lp-cron-log-end',type:'text',maxlength:'17',placeholder:stamp,dir:'ltr'});
    const grace=E('input',{id:'lp-cron-log-grace',type:'number',min:'0',max:'1440',value:'5',dir:'ltr'});
    const log=area('lp-cron-log-input',s[5],5), desc=info(s[17]), msg=status('lp-cron-log-status'), list=E('ol',{class:'lp-log',id:'lp-cron-log-results'});
    log.placeholder=stamp+' ok';log.maxLength=320000;
    const tags={ok:8,failed:9,missing:10,pending:11};let result=null;
    const save=button('lp-cron-log-save',s[7],()=>{if(result)download('cron-log-review.csv','scheduled_utc,status\r\n'+result.rows.map(x=>x.at+','+x.state).join('\r\n')+'\r\n','text/csv;charset=utf-8');});save.disabled=true;
    function clear(){list.replaceChildren();msg.textContent='';result=null;save.disabled=true;}
    [input,start,end,grace,log].forEach(el=>el.addEventListener('input',clear));
    const check=button('lp-cron-log-check',s[6],()=>{
      clear();const r=cronReview(input.value.trim(),start.value.trim(),end.value.trim(),grace.value===''?NaN:Number(grace.value),log.value,Date.now(),matcher);
      if(r.error){msg.textContent=r.error==='line'?s[16]+' '+r.line+'. '+s[17]:s[{window:12,grace:13,cron:14,size:15}[r.error]];return;}
      if(!r.rows.length){msg.textContent=s[18];return;}
      msg.textContent=Object.keys(tags).map(k=>s[tags[k]]+': '+r.counts[k]).join(' · ')+(r.rows.length>100?' · '+s[19]:'');
      list.append(...r.rows.slice(0,100).map(x=>E('li',{},E('bdi',{dir:'ltr',text:x.at}),E('span',{text:' · '+s[tags[x.state]]}))));result=r;save.disabled=false;
    });
    return E('details',{id:'lp-cron-log',class:'lp-box lp-cron-review'},E('summary',{text:s[0]}),info(s[1]),row(label(s[2],start),label(s[3],end),label(s[4],grace)),label(s[5],log),desc,row(check,save),msg,list);
  }
  function cronUI(lang,input,output,cronNext,matcher){
    const t=tr(lang);
    return [row(button('lp-cron-export',t[30],()=>{
      const expr=input.value.trim(),now=new Date();
      if(expr.length>120){output.textContent=t[32];return;}
      const r=cronNext(expr,now,20); if(!r.ok){output.textContent=t[32]+' '+r.err;return;}
      download('cron-runs.ics',icsCalendar(r.runs,expr,t[33],now),'text/calendar;charset=utf-8');
    })),info(t[31]),cronReviewUI(lang,input,matcher)];
  }
  const zip = files => root.fflate.zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,root.fflate.strToU8(v)])),{level:3});
  let renderer=0, diagramMarkup;
  function prepareDiagramFrame() {
    if(!diagramMarkup)diagramMarkup=Promise.all(['vendor/mermaid/mermaid.min.js','diagram-frame.js'].map(async url=>{
      const res=await fetch(url);if(!res.ok)throw Error('Diagram engine not available.');return res.text();
    })).then(parts=>{
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
      const policy=`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`;
      return '<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><title>Local diagram renderer</title><div id="diagram-root"></div>'+parts.map(body=>'<script nonce="'+nonce+'">'+body.replace(/<\/script/gi,'<\\/script')+'</script>').join('');
    }).catch(err=>{diagramMarkup=null;throw err;});
    return diagramMarkup;
  }
  async function diagramRender(src) {
    const markup=await prepareDiagramFrame();
    return new Promise((resolve,reject)=>{
      const id=++renderer, frame=E('iframe',{sandbox:'allow-scripts',title:'Local Mermaid engine',class:'lp-engine','aria-hidden':'true',tabindex:'-1'});
      const expiry=setTimeout(()=>settle('Diagram engine did not respond.'),14000);
      function settle(err,result){clearTimeout(expiry);window.removeEventListener('message',receive);frame.remove();if(err)reject(Error(err));else resolve(result);}
      function receive(e){if(e.source!==frame.contentWindow || e.origin!=='null' || !e.data || e.data.id!==id)return;settle(e.data.error,e.data.svg);}
      frame.addEventListener('load',()=>frame.contentWindow.postMessage({action:'devtools-render',id,src},'*'),{once:true});
      window.addEventListener('message',receive);frame.srcdoc=markup;document.body.appendChild(frame);
    });
  }
  function diagramName(s, i) {
    return (String(s).replace(/\.(?:mmd|mermaid|txt)$/i,'').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,64)||'diagram')+'-'+(i+1)+'.svg';
  }
  function personalDiagrams(lang,input,run) {
    const s=(lang==='ar' ? [
      'مخططاتي على هذا المتصفح','مفيش حساب مطلوب. الحفظ في المتصفح ده بس، من غير مزامنة بين الأجهزة. أي حد بيستخدم نفس ملف المتصفح يقدر يفتح المخططات دي. نزّل ملف Mermaid لو عايز نسخة احتياطية.',
      'اسم المخطط','المخططات المحفوظة','اختار مخطط محفوظ','احفظ كمخطط جديد','افتح المخطط','حدّث المخطط المختار','احذف المخطط المختار',
      'اكتب اسم ومخطط لحد ٣٢٬٠٠٠ حرف.','في مخطط بالاسم ده بالفعل. اختار اسم تاني أو حدّث المخطط المختار.','وصلت للحد: ٣٠ مخطط. نزّل نسخة واحذف مخطط قديم.',
      'المتصفح ما قدرش يحفظ التغيير. المخطط في المحرر، وتقدر تنزّله.','اتحفظ على المتصفح ده.','اتفتح المخطط.','اتحذف المخطط.',
      'تستبدل النص اللي في المحرر بالمخطط المحفوظ؟','تحدّث المخطط المحفوظ؟','تحذف المخطط المحفوظ؟','مفيش مخطط بالاختيار ده دلوقتي.','المتصفح ما قدرش يفتح المخططات المحفوظة.'
    ] : [
      'My diagrams on this browser','No account needed. Saved diagrams stay in this browser profile and do not sync across devices. Anyone using this same profile can open them. Download the Mermaid source file to keep a backup.',
      'Diagram name','Saved diagrams','Choose a saved diagram','Save as new diagram','Open saved diagram','Update selected diagram','Delete selected diagram',
      'Enter a name and diagram source of up to 32,000 characters.','A diagram already has that name. Use a different name or update the selected diagram.','Limit: 30 saved diagrams. Export a backup before deleting an older one.',
      'The browser could not save the change. Your source is still in the editor and can be downloaded.','Saved in this browser.','Opened saved diagram.','Deleted saved diagram.',
      'Replace the editor text with the saved diagram?','Update this saved diagram?','Delete this saved diagram?','That saved diagram is no longer selected.','The browser could not open your saved diagrams.'
    ]);
    const key='devtools-mermaid-library-v1', name=E('input',{id:'lp-mer-name',type:'text',maxlength:'80',dir:'auto'}), select=E('select',{id:'lp-mer-library'}), msg=status('lp-mer-library-status');
    function load(){
      const raw=localStorage.getItem(key); if(raw===null)return [];
      const docs=JSON.parse(raw);
      if(!Array.isArray(docs)||docs.length>30||docs.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'||typeof x.source!=='string'))throw Error('Invalid library');
      return docs;
    }
    const open=button('lp-mer-lib-open',s[6],()=>{
      try{const doc=load().find(x=>x.id===select.value);if(!doc){msg.textContent=s[19];return;}
        if(input.value.trim()&&input.value!==doc.source&&!confirm(s[16]))return;
        input.value=doc.source;name.value=doc.name;run();msg.textContent=s[14];
      }catch(_){msg.textContent=s[20];}
    });
    function save(update){
      const title=name.value.trim(), source=input.value, selected=select.value;
      if(!title||title.length>80||!source.trim()||source.length>32000){msg.textContent=s[9];return;}
      try{
        const docs=load(), ix=docs.findIndex(x=>x.id===selected);
        if(update&&ix<0){msg.textContent=s[19];return;}
        if(docs.some((x,i)=>(!update||i!==ix)&&x.name.toLowerCase()===title.toLowerCase())){msg.textContent=s[10];return;}
        if(!update&&docs.length>=30){msg.textContent=s[11];return;}
        if(update&&!confirm(s[17]+'\n'+docs[ix].name))return;
        const id=update?selected:crypto.randomUUID(), doc={id,name:title,source};
        if(update)docs[ix]=doc;else docs.unshift(doc);
        localStorage.setItem(key,JSON.stringify(docs));refresh(id);msg.textContent=s[13];
      }catch(_){msg.textContent=s[12];}
    }
    const update=button('lp-mer-lib-update',s[7],()=>save(true));
    const remove=button('lp-mer-lib-delete',s[8],()=>{
      try{const docs=load(), doc=docs.find(x=>x.id===select.value);if(!doc){msg.textContent=s[19];return;}
        if(!confirm(s[18]+'\n'+doc.name))return;
        localStorage.setItem(key,JSON.stringify(docs.filter(x=>x.id!==doc.id)));refresh('');msg.textContent=s[15];
      }catch(_){msg.textContent=s[12];}
    });
    function control(){open.disabled=update.disabled=remove.disabled=!select.value;}
    function refresh(chosen){
      try{
        select.replaceChildren(E('option',{value:'',text:s[4]}),...load().map(x=>E('option',{value:x.id,text:x.name})));
        select.value=chosen;control();
      }catch(_){msg.textContent=s[20];control();}
    }
    select.addEventListener('change',()=>{control();msg.textContent='';});refresh('');
    return E('section',{class:'lp-box lp-mer-library'},E('h3',{text:s[0]}),info(s[1]),label(s[2],name),row(button('lp-mer-lib-new',s[5],()=>save(false))),label(s[3],select),row(open,update,remove),msg);
  }
  function personalSharingSetup(lang) {
    const strings = {
      en: ['Set up your own storage', 'Open Supabase', 'Sign in to Supabase with your own account and create a project. Keep the project URL and publishable key for setup. Never share a password or secret key.', 'This opens Supabase for setup only. DevTools does not connect the project, upload a diagram, or create a share link here.'],
      ar: ['جهّز التخزين على حسابك', 'افتح Supabase', 'سجّل دخول بحسابك على Supabase واعمل مشروع باسمك. احتفظ برابط المشروع ومفتاح النشر للإعداد. ما تشاركش كلمة السر أو أي مفتاح سري.', 'ده لينك لإعداد مشروعك على Supabase بس. أداة DevTools هنا مش بتربط المشروع ولا بترفع المخطط ولا بتعمل رابط مشاركة.'],
      fr: ['Configurer votre propre stockage', 'Ouvrir Supabase', 'Connectez-vous à Supabase avec votre compte et créez un projet. Gardez son URL et sa clé publiable pour la configuration. Ne partagez aucun mot de passe ni clé secrète.', 'Ce lien ouvre Supabase pour la configuration uniquement. DevTools ne connecte pas le projet, ne téléverse pas de diagramme et ne crée pas de lien de partage ici.'],
      de: ['Eigenen Speicher einrichten', 'Supabase öffnen', 'Melde dich mit deinem eigenen Supabase-Konto an und erstelle ein Projekt. Halte die Projekt-URL und den Publishable Key für die Einrichtung bereit. Gib keine Passwörter oder geheimen Schlüssel weiter.', 'Der Link öffnet nur die Einrichtung in Supabase. DevTools verbindet hier kein Projekt, lädt kein Diagramm hoch und erstellt keinen Freigabelink.'],
      zh: ['设置自己的存储', '打开 Supabase', '使用自己的账号登录 Supabase 并创建项目。保留项目网址和可发布密钥以便设置。不要分享密码或私密密钥。', '此链接仅用于打开 Supabase 进行设置。DevTools 不会在此连接项目、上传图表或创建分享链接。'],
      hi: ['अपना स्टोरेज सेट करें', 'Supabase खोलें', 'अपने खाते से Supabase में साइन इन करें और एक प्रोजेक्ट बनाएँ। सेटअप के लिए प्रोजेक्ट URL और पब्लिशेबल कुंजी संभालकर रखें। पासवर्ड या गुप्त कुंजी शेयर न करें।', 'यह लिंक सिर्फ़ सेटअप के लिए Supabase खोलता है। DevTools यहाँ प्रोजेक्ट नहीं जोड़ता, डायग्राम अपलोड नहीं करता और शेयर लिंक नहीं बनाता।'],
      ko: ['내 저장소 설정', 'Supabase 열기', '본인 계정으로 Supabase에 로그인해 프로젝트를 만드세요. 설정에 필요한 프로젝트 URL과 공개용 키를 보관하세요. 비밀번호나 비밀 키를 공유하지 마세요.', '이 링크는 설정을 위해 Supabase만 엽니다. 여기서 DevTools는 프로젝트를 연결하거나, 다이어그램을 업로드하거나, 공유 링크를 만들지 않습니다.']
    };
    const [title, action, steps, scope] = strings[lang] || strings.en;
    return E('details',{class:'lp-box',id:'lp-mer-own-storage'},E('summary',{text:title}),info(scope),info(steps),
      E('a',{href:'https://supabase.com/dashboard',target:'_blank',rel:'noopener noreferrer',text:action}));
  }
  function diagramUI(lang,input,run) {
    const t=tr(lang), source=inpFile('lp-mmd-open','.mmd,.mermaid,.txt',t[28]);
    source.addEventListener('change',async()=>{
      const f=source.files[0],original=input.value;source.value='';
      if(!f || f.size>32000 || !f.size)return;
      if(input.value.trim() && !confirm(t[5]))return;
      const s=await f.text();if(input.value!==original)return;input.value=s;run();
    });
    const panel=E('details',{class:'lp-box'}), file=inpFile('lp-mer-batch','.mmd,.mermaid,.txt',t[20],true), list=E('ul',{id:'lp-mer-list',class:'lp-log'}), p=status('lp-mer-status');
    let payload=null, rev=0;
    const save=button('lp-mer-save',t[21],()=>{if(payload)download('mermaid-diagrams.zip',zip(payload),'application/zip');});save.disabled=true;
    file.addEventListener('change',async()=>{
      const files=[...file.files], job=++rev; payload=null;list.replaceChildren();save.disabled=true;p.textContent='';
      if(!files.length || files.length>12){p.textContent=files.length?t[23]:t[26];return;}
      const data=Object.create(null); let count=0;
      for(let i=0;i<files.length;i++){
        if(job!==rev)return;
        const f=files[i], line=E('li',{text:f.name+' · '+t[24]});list.append(line);
        try{
          if(!f.size || f.size>32000)throw Error(t[27]);
          const svg=await diagramRender(await f.text());
          if(job!==rev)return;
          data[diagramName(f.name,i)]=svg;line.textContent=f.name+' · '+t[25];count++;
        }catch(e){line.textContent=f.name+' · '+e.message;}
      }
      if(job!==rev)return;
      p.textContent=count+' / '+files.length+(count<files.length?' · '+t[60]:'');
      if(count){payload=data;save.disabled=false;}
    });
    panel.append(E('summary',{text:t[19]}),info(t[23]),label(t[20],file),p,list,row(save));
    return [personalDiagrams(lang,input,run),personalSharingSetup(lang),label(t[28],source),row(button('lp-mer-source',t[57],()=>download('diagram.mmd',input.value,'text/plain;charset=utf-8'))),panel];
  }
  const studioInitialHTML = `<article class="card">\n  <span class="eyebrow">DEVTOOLS / LOCAL STUDIO</span>\n  <h1>Hello, browser.</h1>\n  <p>Edit the HTML and CSS, then refresh this preview.</p>\n</article>`;
  const studioInitialCSS = `body {\n  margin: 0; padding: 2rem 1rem;\n  font: 16px system-ui, sans-serif;\n  background: #e8f6f7; color: #143a46;\n}\n.card {\n  max-width: 36rem; margin: auto; padding: 1.5rem;\n  background: white; border-radius: 1rem;\n}\n.eyebrow { font-size: .7rem; font-weight: bold; letter-spacing: .14em; }`;
  const studioTags=new Set('article section main aside header footer nav div span p h1 h2 h3 h4 h5 h6 b strong i em u s small mark abbr code pre kbd samp var blockquote figure figcaption ul ol li dl dt dd hr br table thead tbody tfoot tr th td sub sup details summary time address ruby rt rp bdi bdo q cite ins del'.split(' '));
  const studioAttrs=new Set('class id style title lang dir role colspan rowspan scope open datetime tabindex'.split(' '));
  function previewCSS(css){
    // No network-capable CSS functions, escaped syntax, or externally loaded stylesheets.
    // CSSOM parses first so comments cannot splice forbidden tokens back together.
    const sheet=new CSSStyleSheet();
    const clean=css.replace(/\\[0-9a-f]{1,6}\s?|\\[^\r\n]/gi, '');
    sheet.replaceSync(clean.replace(/@import\b[^;]*;?/gi,''));
    return [...sheet.cssRules].map(r=>r.cssText).filter(s=>!/[\\]/.test(s)&&!/(?:url|src|image|image-set|-webkit-image-set)\s*\(/i.test(s)).join('\n');
  }
  function studioPage(markup,css) {
    const template=document.createElement('template');template.innerHTML=markup;
    // The template is inert. Only ordinary HTML elements and non-network attributes enter the sandbox.
    for(const n of [...template.content.querySelectorAll('*')]){
      if(n.namespaceURI!=='http://www.w3.org/1999/xhtml'||!studioTags.has(n.localName)){n.remove();continue;}
      for(const a of [...n.attributes]) if(!studioAttrs.has(a.name)&&!/^aria-[a-z]+$/.test(a.name))n.removeAttributeNode(a);
      const style=n.getAttribute('style');if(style){const clean=previewCSS('x{'+style+'}');n.setAttribute('style',clean.slice(clean.indexOf('{')+1,clean.lastIndexOf('}')).trim());}
    }
    const csp="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";
    return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><style>'+previewCSS(css).replace(/<\/style/gi,'<\\/style')+'</style>'+template.innerHTML;
  }
  const qrStrings={
    en:['Save PNG','Batch QR export','One payload per line, up to 24 lines; 512 UTF-8 bytes per line. Keeps input order and respects the selected correction level.','QR payloads','Make PNG and SVG ZIP','ZIP ready','Enter 1–24 nonempty lines.','Line exceeds 512 UTF-8 bytes.','Some lines failed. The ZIP contains only successful codes.','Codes do not track scans. For a destination you can change, encode a stable URL you control.','Save preview PNG','Save a screenshot of the 680 × 400 local screenshot layout. Long content is clipped; no websites or external assets are captured.','This browser could not save the PNG. Try Chrome or save the page sources.','Preview PNG saved.'],
    ar:['احفظ PNG','تصدير مجموعة رموز QR','اكتب قيمة في كل سطر، لحد ٢٤ سطر، و٥١٢ بايت لكل سطر. الترتيب ومستوى تصحيح الأخطاء زي ما اخترتهم.','محتوى رموز QR','اعمل ملف ZIP فيه PNG وSVG','ملف ZIP جاهز','اكتب من ١ لـ٢٤ سطر مش فاضي.','السطر أطول من ٥١٢ بايت.','فيه سطور فشلت. الملف فيه الرموز الناجحة بس.','الرموز مش بتسجل عمليات المسح. لو عايز تغير الوجهة، استخدم رابط ثابت تحت سيطرتك.','احفظ لقطة المعاينة PNG','احفظ لقطة محلية بمقاس ٦٨٠ × ٤٠٠. الجزء اللي برّه الصورة مش هيظهر، ومفيش تصوير لمواقع أو تحميل مصادر خارجية.','المتصفح ما قدرش يحفظ الصورة. جرّب كروم أو نزّل ملفات الصفحة.','تم حفظ لقطة المعاينة.'],
    fr:['Enregistrer le PNG','Export QR groupé','Un texte par ligne, 24 lignes au plus, 512 octets UTF-8 par ligne. Ordre et correction conservés.','Contenus QR','Créer un ZIP PNG et SVG','ZIP prêt','Saisissez de 1 à 24 lignes non vides.','La ligne dépasse 512 octets UTF-8.','Le ZIP contient uniquement les codes réussis.','Aucun suivi des lectures. Pour pouvoir changer la destination, utilisez une URL stable que vous contrôlez.','Enregistrer l’aperçu en PNG','Capture locale 680 × 400, contenu long tronqué, sans site ni ressource externe.','PNG indisponible dans ce navigateur. Essayez Chrome ou téléchargez les sources.','PNG enregistré.'],
    de:['PNG speichern','QR-Stapelexport','Ein Inhalt pro Zeile, höchstens 24 Zeilen und 512 UTF-8-Bytes pro Zeile. Reihenfolge und Fehlerkorrektur bleiben erhalten.','QR-Inhalte','PNG und SVG als ZIP erstellen','ZIP bereit','1 bis 24 nicht leere Zeilen eingeben.','Zeile über 512 UTF-8-Bytes.','Das ZIP enthält nur erfolgreiche Codes.','Keine Scan-Verfolgung. Für ein änderbares Ziel eine eigene, feste URL verwenden.','Vorschau als PNG speichern','Lokale Aufnahme 680 × 400. Lange Inhalte werden abgeschnitten. Keine Websites oder externen Ressourcen.','PNG nicht verfügbar. Chrome versuchen oder Quellen speichern.','PNG gespeichert.'],
    zh:['保存 PNG','批量导出二维码','每行一项，最多 24 行，每行最多 512 个 UTF-8 字节。保留顺序和纠错级别。','二维码内容','创建 PNG 和 SVG 压缩包','压缩包已就绪','请输入 1 至 24 个非空行。','超过 512 个 UTF-8 字节。','压缩包仅包含成功的二维码。','不跟踪扫描。要更改目标，请使用你管理的固定链接。','保存预览 PNG','保存 680 × 400 的本地预览截图。长内容会截断，不截取网站或外部资源。','无法保存 PNG。请试用 Chrome 或下载源码。','已保存 PNG。'],
    hi:['PNG सहेजें','बैच QR एक्सपोर्ट','हर लाइन में एक मान, अधिकतम 24 लाइनें और प्रति लाइन 512 UTF-8 बाइट। क्रम और सुधार स्तर बना रहता है।','QR सामग्री','PNG और SVG का ZIP बनाएँ','ZIP तैयार है','1 से 24 गैर-खाली लाइनें डालें।','लाइन 512 UTF-8 बाइट से लंबी है।','ZIP में सिर्फ़ सफल कोड हैं।','स्कैन ट्रैक नहीं होते। मंज़िल बदलने के लिए अपना स्थायी URL डालें।','प्रीव्यू PNG सहेजें','680 × 400 की स्थानीय तस्वीर। लंबा हिस्सा कट सकता है। वेबसाइट या बाहरी सामग्री शामिल नहीं होती।','PNG नहीं सहेजा जा सका। Chrome आज़माएँ या स्रोत डाउनलोड करें।','PNG सहेज लिया।'],
    ko:['PNG 저장','QR 일괄 내보내기','한 줄에 하나, 최대 24줄, 줄마다 UTF-8 512바이트까지. 순서와 오류 정정 수준을 유지합니다.','QR 내용','PNG와 SVG ZIP 만들기','ZIP 준비 완료','비어 있지 않은 줄을 1~24개 입력하세요.','UTF-8 512바이트를 초과했습니다.','ZIP에는 성공한 코드만 들어 있습니다.','스캔을 추적하지 않습니다. 목적지를 바꾸려면 직접 관리하는 고정 URL을 사용하세요.','미리보기 PNG 저장','680 × 400 로컬 미리보기를 저장합니다. 긴 내용은 잘리며 외부 사이트나 리소스는 포함하지 않습니다.','PNG를 저장할 수 없습니다. Chrome을 사용하거나 소스를 저장하세요.','PNG를 저장했습니다.']
  };
  const qtr=lang=>qrStrings[lang]||qrStrings.en;
  function qrCanvas(q) {
    const scale=Math.min(12,Math.floor(1800/(q.size+8))), c=document.createElement('canvas');
    c.width=c.height=(q.size+8)*scale;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';
    q.modules.forEach((r,y)=>r.forEach((on,x)=>{if(on)ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));
    return c;
  }
  function canvasBlob(c){return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('PNG not available')),'image/png'));}
  function qrSinglePng(q){return canvasBlob(qrCanvas(q));}
  function qrSingleButton(lang){return button('lp-qr-png',qtr(lang)[0],async()=>{
    const q=document.getElementById('lp-qr-png').qrCode;if(q)download('qr.png',await qrSinglePng(q),'image/png');
  });}
  function qrBatchUI(lang,level,encode,svg){
    const t=qtr(lang), form=E('details',{class:'lp-box'}), rows=area('lp-qr-batch',t[3],5), p=status('lp-qr-status');
    rows.maxLength=16000;
    const list=E('ul',{id:'lp-qr-errors',class:'lp-log'});let generation=0;
    const run=button('lp-qr-batch-download',t[4],async()=>{
      const seq=++generation, all=rows.value.split(/\r\n?|\n/).map((value,i)=>({value,i:i+1})).filter(x=>x.value.trim()), ecc=level.value;
      p.textContent='';list.replaceChildren();
      if(!all.length||all.length>24){p.textContent=t[6];return;}
      run.disabled=true;
      const files=Object.create(null), te=new TextEncoder();let succeeded=0;
      try{
        for(const item of all){
          if(seq!==generation)return;
          if(te.encode(item.value).length>512){list.append(E('li',{text:'#'+item.i+' · '+t[7]}));continue;}
          const q=encode(item.value,ecc);if(!q.ok){list.append(E('li',{text:'#'+item.i+' · '+q.err}));continue;}
          const png=await canvasBlob(qrCanvas(q));if(seq!==generation)return;
          const k='qr-'+String(item.i).padStart(2,'0');files[k+'.svg']=te.encode(svg(q,4));files[k+'.png']=new Uint8Array(await png.arrayBuffer());succeeded++;
        }
        if(seq!==generation)return;
        if(succeeded)download('qr-codes.zip',root.fflate.zipSync(files,{level:3}),'application/zip');
        p.textContent=succeeded+' / '+all.length+' · '+t[succeeded===all.length?5:8];
      }catch(e){if(seq===generation)p.textContent=String(e.message||e);}finally{run.disabled=false;}
    });
    rows.addEventListener('input',()=>{++generation;p.textContent='';list.replaceChildren();});
    level.addEventListener('change',()=>{++generation;p.textContent='';list.replaceChildren();});
    form.append(E('summary',{text:t[1]}),info(t[2]),label(t[3],rows),row(run),p,list);
    return [info(t[9]),form];
  }
  async function studioPng(markup,css){
    const WIDTH=680, HEIGHT=400;
    async function render(body,style){
      const frame=studioPage(body,style), svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      // Use the same sanitized markup and CSS from the preview, serializing as XHTML in an SVG image.
      const doc=new DOMParser().parseFromString(frame,'text/html'), box=document.createElementNS('http://www.w3.org/1999/xhtml','div');
      const st=document.createElementNS('http://www.w3.org/1999/xhtml','style');
      box.className='capture-root';box.style.cssText=`width:${WIDTH}px;height:${HEIGHT}px;box-sizing:border-box;`;
      const content=document.createElementNS('http://www.w3.org/1999/xhtml','div');content.className='capture-body';
      // Mirror the most useful document-level selectors when drawing within the image.
      const authored=new CSSStyleSheet();authored.replaceSync(doc.querySelector('style')?.textContent||'');
      function mapRules(rules){return [...rules].map(r=>{
        if(r.type===1){const sel=r.selectorText.replace(/(^|[\s,>+~(])(?:body|html)(?![\w.-])|:root\b/gi,(m,prefix)=> (prefix||'')+'.capture-body');return sel+'{'+r.style.cssText+'}';}
        if(r.type===4)return '@media '+r.conditionText+'{'+mapRules(r.cssRules)+'}';
        if(r.type===12)return '@supports '+r.conditionText+'{'+mapRules(r.cssRules)+'}';
        return r.cssText;
      }).join('\n');}
      st.textContent='.capture-body{margin:8px;min-height:100%;box-sizing:border-box;} .capture-root{background:white;color:black;overflow:hidden;} '+mapRules(authored.cssRules);
      content.append(...[...doc.body.childNodes].map(n=>document.importNode(n,true)));box.append(st,content);
      svg.setAttribute('width',WIDTH);svg.setAttribute('height',HEIGHT);
      const fo=document.createElementNS('http://www.w3.org/2000/svg','foreignObject');fo.setAttribute('width',WIDTH);fo.setAttribute('height',HEIGHT);fo.append(box);svg.append(fo);
      const image=new Image(); image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await image.decode();
      const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;c.getContext('2d').drawImage(image,0,0);return c;
    }
    if(!studioPng.support)studioPng.support=(async()=>{
      const probe=await render('<div class="probe"></div>','.probe{height:20px;background:#c82143}');
      const pixel=probe.getContext('2d').getImageData(10,10,1,1).data;
      if(pixel[0]!==200||pixel[1]!==33||pixel[2]!==67||pixel[3]!==255)throw Error('Screenshot canvas not supported');
    })();
    await studioPng.support;
    return canvasBlob(await render(markup,css));
  }
  function studioUI(lang) {
    const t=tr(lang), q=qtr(lang), html=area('lp-studio-html',t[36],7), css=area('lp-studio-css',t[37],8), p=status('lp-studio-status');
    html.value=studioInitialHTML;css.value=studioInitialCSS;
    const frame=E('iframe',{id:'lp-studio-preview',title:t[40],sandbox:'',class:'lp-studio-frame'});
    function valid(){const ok=html.value.length<=100000&&css.value.length<=100000;p.textContent=ok?'':t[41];return ok;}
    function draw(){if(valid())frame.srcdoc=studioPage(html.value,css.value);}
    const save=button('lp-studio-save',t[39],()=>{
      if(!valid())return;
      // Export the same safe preview HTML, splitting the user-authored CSS into a local stylesheet.
      const text=studioPage(html.value,'').replace("style-src 'unsafe-inline'", "style-src 'unsafe-inline' 'self'").replace('<style></style>','<link rel="stylesheet" href="style.css">');
      download('static-page.zip',zip({'index.html':text,'style.css':previewCSS(css.value)}),'application/zip');
    });
    const png=button('lp-studio-png',q[10],async()=>{
      if(!valid())return; png.disabled=true;const h=html.value,c=css.value;
      try {const blob=await studioPng(h,c);if(html.value!==h||css.value!==c)return;download('static-preview.png',blob,'image/png');p.textContent=q[13];}
      catch (_) {p.textContent=q[12];} finally {png.disabled=false;}
    });
    // Render only when opened so the homepage does not start extra frame work.
    return [E('h2',{text:t[34]}),info(t[35]),E('div',{class:'lp-editors'},label(t[36],html),label(t[37],css)),row(button('lp-studio-run',t[38],draw),save,png),info(q[11]),p,frame];
  }
  function gitRows(s) {
    const lines=String(s).replace(/\r\n?/g,'\n').split('\n');
    // Support git log --oneline, full git log, or hash<TAB>author<TAB>subject.
    const out=[];let current=null;
    for(const line of lines){
      let m=/^commit\s+([a-f0-9]{7,64})(?:\s|$)/i.exec(line);
      if(m){current={hash:m[1],author:'',subject:''};out.push(current);continue;}
      if(current){m=/^Author:\s*(.+)/.exec(line);if(m){current.author=m[1];continue;}m=/^ {4}(\S.*)/.exec(line);if(m&&!current.subject){current.subject=m[1];continue;}}
      m=/^([a-f0-9]{7,64})\t([^\t]*)\t(.*)$/i.exec(line);
      if(m){current=null;out.push({hash:m[1],author:m[2],subject:m[3]});continue;}
      m=/^([a-f0-9]{7,64})(?: +)(.*)$/i.exec(line);
      if(m){current=null;out.push({hash:m[1],author:'',subject:m[2]});}
      if(out.length>=2000)break;
    }
    return out;
  }
  function gitMerge(base,left,right) {
    const split=s=>String(s).replace(/\r\n?/g,'\n').split('\n');
    const [o,a,b]=[base,left,right].map(split);
    if([o,a,b].some(x=>x.length>2000)||[base,left,right].some(x=>x.length>100000))throw Error('Size limit');
    const r=root.Diff3.mergeDiff3(a,o,b,{label:{a:'LEFT',o:'BASE',b:'RIGHT'}});
    return {conflict:r.conflict,text:r.result.join('\n')};
  }
  const integrationStrings={
    en:['Open local Git repository','Select the .git directory only. Your working files, remotes, hooks and Git configuration are not opened. Read-only; up to 40 commits per local branch.','Select .git directory','Read selected branch','Reading local Git objects…','Current Git branch','Choose a branch','No commits found.','Close snapshot','Commit history','Project setup recipes','Generate starter snippets for your own Docsify, Node.js or Jest project. Nothing is installed, run or uploaded here.','Recipe','Docsify and Mermaid','Node.js environment files','Jest mock clock','Copy snippet','Save snippet','The Docsify example uses version-pinned browser dependencies. Save as index.html and consult the linked guide before adding it to your project.','These examples use built-in Node.js 22+ environment loading. Keep .env out of Git and never paste secrets into this tool.','Uses Jest modern fake timers. The example restores real timers after every test.','Official docs'],
    ar:['افتح مستودع Git محلي','اختار مجلد .git بس. الأداة مش بتفتح ملفات المشروع أو إعدادات Git أو بيانات المستودع البعيد. قراءة فقط، لحد ٤٠ تعديل لكل فرع.','اختار مجلد .git','اقرأ الفرع المختار','جاري قراءة سجل Git المحلي…','فرع Git الحالي','اختار فرع','مفيش تعديلات في السجل.','اقفل النسخة','سجل التعديلات','أمثلة إعداد المشاريع','جهّز مقاطع كود لمشروعك في Docsify أو Node.js أو Jest. مفيش تثبيت أو تشغيل أو رفع ملفات من هنا.','المثال','Docsify مع Mermaid','ملفات إعدادات Node.js','تثبيت الساعة في اختبارات Jest','انسخ الكود','احفظ الكود','مثال Docsify بيحدد إصدارات المكتبات. احفظه باسم index.html وراجع الشرح قبل إضافته لمشروعك.','الأمثلة بتستخدم تحميل الإعدادات المدمج في Node.js 22 أو أحدث. ما ترفعش .env على Git وما تدخلش أسرار في الأداة.','المثال بيستخدم ساعات Jest التجريبية الحديثة وبيرجع الساعة الحقيقية بعد كل اختبار.','الشرح'],
    fr:['Ouvrir un dépôt Git local','Choisissez uniquement .git. Aucun fichier de travail, dépôt distant, configuration ou hook ne sera ouvert. Lecture seule, 40 commits par branche.','Choisir le dossier .git','Lire la branche','Lecture des objets Git…','Branche Git actuelle','Choisir une branche','Aucun commit trouvé.','Fermer le dépôt','Historique des commits','Exemples de configuration','Créez des exemples pour Docsify, Node.js ou Jest. Aucune installation, exécution ou transmission.','Exemple','Docsify et Mermaid','Fichiers d’environnement Node.js','Horloge simulée Jest','Copier le code','Enregistrer le code','Versions fixes pour Docsify. Enregistrez index.html et consultez le guide.','Node.js 22+. Gardez les fichiers .env hors de Git et ne collez pas de secrets ici.','Horloge Jest moderne restaurée après chaque test.','Documentation'],
    de:['Lokales Git-Repository öffnen','Nur .git auswählen. Arbeitsdateien, Remotes, Hooks und Git-Konfiguration werden nicht geöffnet. Nur Lesen, maximal 40 Commits je Branch.','.git-Ordner auswählen','Branch lesen','Git-Objekte werden gelesen…','Aktueller Branch','Branch wählen','Keine Commits gefunden.','Snapshot schließen','Commit-Verlauf','Projektbeispiele','Vorlagen für Docsify, Node.js oder Jest. Keine Installation, Ausführung oder Uploads.','Vorlage','Docsify und Mermaid','Node.js-Umgebungsdateien','Jest-Testuhr','Code kopieren','Code speichern','Feste Docsify-Versionen. Als index.html speichern und Anleitung lesen.','Node.js 22+. .env nicht in Git einchecken oder Geheimnisse hier einfügen.','Moderne Jest-Testuhr; nach jedem Test wird die echte Uhr wiederhergestellt.','Dokumentation'],
    zh:['打开本地 Git 仓库','仅选择 .git 目录。不会打开工作文件、远程仓库、钩子或配置。只读；每个分支最多 40 条提交。','选择 .git 目录','读取所选分支','正在读取本地 Git 对象…','当前 Git 分支','选择分支','未找到提交。','关闭快照','提交历史','项目配置示例','为 Docsify、Node.js 或 Jest 生成片段。不安装、执行或上传。','示例','Docsify 与 Mermaid','Node.js 环境文件','Jest 模拟时钟','复制代码','保存代码','Docsify 示例固定依赖版本。保存为 index.html 并查看指南。','Node.js 22+。勿将 .env 提交到 Git 或在此粘贴机密。','使用 Jest 现代模拟定时器，每个测试后恢复。','文档'],
    hi:['स्थानीय Git रिपॉज़िटरी खोलें','सिर्फ़ .git चुनें। वर्किंग फ़ाइलें, रिमोट, हुक या कॉन्फ़िगरेशन नहीं खुलते। केवल पढ़ने के लिए, हर ब्रांच के 40 कमिट तक।','.git फ़ोल्डर चुनें','ब्रांच पढ़ें','स्थानीय Git ऑब्जेक्ट पढ़े जा रहे हैं…','मौजूदा Git ब्रांच','ब्रांच चुनें','कोई कमिट नहीं मिला।','स्नैपशॉट बंद करें','कमिट इतिहास','प्रोजेक्ट सेटअप उदाहरण','Docsify, Node.js या Jest के लिए नमूना कोड बनाएँ। यहाँ इंस्टॉल, रन या अपलोड नहीं होता।','उदाहरण','Docsify और Mermaid','Node.js एनवायरनमेंट फ़ाइलें','Jest नकली घड़ी','कोड कॉपी करें','कोड सहेजें','Docsify उदाहरण की लाइब्रेरी के संस्करण तय हैं। index.html सहेजें और गाइड देखें।','Node.js 22+। .env को Git से बाहर रखें और यहाँ सीक्रेट न डालें।','आधुनिक Jest फ़ेक टाइमर हर टेस्ट के बाद रीसेट होते हैं।','डॉक्यूमेंटेशन'],
    ko:['로컬 Git 저장소 열기','.git 폴더만 선택하세요. 작업 파일, 원격 저장소, 훅, 설정을 열지 않습니다. 읽기 전용, 브랜치당 최대 40개 커밋.','.git 폴더 선택','브랜치 읽기','로컬 Git 객체를 읽는 중…','현재 Git 브랜치','브랜치 선택','커밋을 찾지 못했습니다.','스냅샷 닫기','커밋 기록','프로젝트 설정 예제','Docsify, Node.js 또는 Jest용 시작 코드를 만듭니다. 설치, 실행, 업로드하지 않습니다.','예제','Docsify와 Mermaid','Node.js 환경 파일','Jest 모의 시계','코드 복사','코드 저장','Docsify 의존성 버전이 고정되어 있습니다. index.html로 저장 후 안내서를 확인하세요.','Node.js 22+ 필요. .env를 Git에 올리거나 비밀을 여기에 붙여넣지 마세요.','최신 Jest 가짜 타이머를 쓰고 테스트마다 실제 타이머를 복원합니다.','문서']
  };
  const it=lang=>integrationStrings[lang]||integrationStrings.en;
  function snapshotUI(lang){
    const s=it(lang), files=inpFile('lp-git-snapshot','',s[2],true); files.setAttribute('webkitdirectory','');
    const pane=E('details',{id:'lp-git-snapshot-pane',class:'lp-box'},E('summary',{text:s[0]}),info(s[1]),label(s[2],files));
    const select=E('select',{id:'lp-git-branches','aria-label':s[6]}), p=status('lp-git-snapshot-status'), history=E('ol',{id:'lp-git-commits',class:'lp-log','aria-label':s[9]});
    let worker=null, timer, job=0;
    const selected=E('p',{id:'lp-git-selection',class:'muted lp-note'});
    const read=button('lp-git-read',s[3],readBranch), close=button('lp-git-close',s[8],clear);
    read.disabled=true;close.disabled=true;select.disabled=true;
    function clear(){job++;clearTimeout(timer);if(worker)worker.terminate();worker=null;select.replaceChildren();history.replaceChildren();files.value='';p.textContent='';selected.textContent='';read.disabled=true;close.disabled=true;select.disabled=true;}
    function send(data){clearTimeout(timer);const seq=++job;p.textContent=s[4];read.disabled=true;worker.postMessage({...data,job:seq});timer=setTimeout(()=>{clear();p.textContent='Timeout: Git snapshot too large or unsupported.';},14000);}
    function readBranch(){if(!worker||!select.value)return;history.replaceChildren();send({action:'read',ref:select.value});}
    files.addEventListener('change',()=>{
      const picked=Array.from(files.files);clear();if(!picked.length)return;
      worker=new Worker('git-snapshot-worker.js');close.disabled=false;
      worker.onerror=()=>{clear();p.textContent='Git snapshot engine unavailable.';};
      worker.onmessage=({data})=>{
        if(data.job!==job)return;clearTimeout(timer);
        if(data.error){p.textContent=data.error;read.disabled=!select.options.length;return;}
        if(data.branches){
          select.append(E('option',{value:'HEAD',text:'HEAD'+(data.active?' · '+s[5]+': '+data.active:'')}));
          for(const name of data.branches)select.append(E('option',{value:name,text:name}));
          select.disabled=false; selected.textContent='.git · '+data.mapped; readBranch();return;
        }
        p.textContent=data.rows.length?String(data.rows.length)+' · '+s[9]:s[7];read.disabled=false;
        for(const r of data.rows){
          const d=new Date(r.stamp*1000); const stamp=Number.isFinite(d.getTime())?d.toISOString().slice(0,10):'';
          history.append(E('li',{dir:'auto'},E('code',{text:r.short,title:r.oid}),E('strong',{text:r.subject}),E('span',{class:'muted',text:[r.author,stamp,r.parents.length>1?'↳ '+r.parents.join(', '):''].filter(Boolean).join(' · ')})));
        }
      };
      send({action:'open',files:picked.map(file=>({file,path:file.webkitRelativePath || file.name}))});
    });
    pane.addEventListener('toggle',()=>{if(!pane.open&&worker)clear();});
    pane.disposeSnapshot=clear;
    pane.append(selected,select,row(read,close),p,history);return pane;
  }
  function gitUI(lang) {
    const t=tr(lang), log=area('lp-git-log',t[44],4), find=E('input',{type:'search',id:'lp-git-find',placeholder:t[45],dir:'auto'}), file=inpFile('lp-git-file','.txt,.log,.tsv',t[46]);
    const list=E('ol',{class:'lp-log',id:'lp-git-rows'}), p=status('lp-git-status');
    const help=E('code',{dir:'ltr',text:"git log --format='%h%x09%an%x09%s' > git-log.txt"});
    function draw(){
      const q=find.value.toLowerCase().trim(); list.replaceChildren();
      if(log.value.length>100000){p.textContent=t[41];return;}
      const rows=gitRows(log.value).filter(x=>[x.hash,x.author,x.subject].some(s=>s.toLowerCase().includes(q)));p.textContent=log.value.trim()?(rows.length?String(Math.min(200,rows.length))+' / '+rows.length:t[54]):'';
      for(const r of rows.slice(0,200))list.append(E('li',{dir:'auto'},E('code',{text:r.hash}),E('strong',{text:r.subject}),E('span',{text:r.author,class:'muted'})));
    }
    let timer;function schedule(){clearTimeout(timer);timer=setTimeout(draw,120);}
    [log,find].forEach(x=>x.addEventListener('input',schedule));
    file.addEventListener('change',async()=>{const f=file.files[0],original=log.value;file.value='';if(!f)return;if(f.size>400000){p.textContent=t[41];return;}try{const s=await f.text();if(log.value!==original)return;log.value=s;draw();}catch(_){p.textContent=t[27];}});
    const boxes=[47,48,49].map((j,i)=>area('lp-git-'+['base','left','right'][i],t[j],4)), result=area('lp-git-merged',t[51],5), mergeStatus=status('lp-git-merge-status');
    const save=button('lp-git-save',t[51],()=>download('merged.txt',result.value,'text/plain;charset=utf-8'));save.disabled=true;
    boxes.forEach(x=>x.addEventListener('input',()=>{save.disabled=true;result.value='';mergeStatus.textContent='';}));
    function merge(){try {const r=gitMerge(...boxes.map(x=>x.value));result.value=r.text;mergeStatus.textContent=t[r.conflict?52:53];save.disabled=false;}catch(_){result.value='';mergeStatus.textContent=t[41]+' (2,000 lines)';save.disabled=true;}}
    const logPanel=E('details',{class:'lp-box',open:''},E('summary',{text:t[44]}),info(t[55]),help,label(t[46],file),log,label(t[45],find),p,list);
    const mergePanel=E('details',{class:'lp-box'},E('summary',{text:t[50]}),E('div',{class:'lp-editors'},...boxes.map((x,i)=>label(t[47+i],x))),row(button('lp-git-run',t[50],merge),save),mergeStatus,result);
    return [E('h2',{text:t[42]}),info(t[43]),snapshotUI(lang),logPanel,mergePanel];
  }
  function recipesUI(lang){
    const s=it(lang), recipes=root.DevProjectRecipes, out=area('lp-recipe-source',s[10],12), p=status('lp-recipe-status');out.readOnly=true;
    const chooser=E('select',{id:'lp-recipe','aria-label':s[12]}), link=E('a',{target:'_blank',rel:'noopener noreferrer',text:s[21]}), note=info('');
    ['docsify','env','jest'].forEach((key,i)=>chooser.append(E('option',{value:key,text:s[13+i]})));
    function set(){out.value=recipes[chooser.value].text;out.scrollTop=0;p.textContent='';link.href=recipes[chooser.value].url;note.textContent=s[18+chooser.selectedIndex];}
    chooser.addEventListener('change',set);set();
    return [E('h2',{text:s[10]}),info(s[11]),label(s[12],chooser),note,link,out,row(button('lp-recipe-copy',s[16],async()=>{p.textContent=await copy(out)?tr(lang)[6]:tr(lang)[7];}),button('lp-recipe-save',s[17],()=>download(recipes[chooser.value].file,out.value,'application/octet-stream'))),p];
  }
  return {readmeStarter,renderMarkdown,readmeUI,icsCalendar,cronReview,cronUI,diagramRender,diagramUI,diagramName,qrSingleButton,qrSinglePng,qrBatchUI,studioUI,gitRows,gitMerge,gitUI,recipesUI};
});
