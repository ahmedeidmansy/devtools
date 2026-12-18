(function (root) {
  'use strict';
  const translations = {
    en: ['RAG evidence trail','Find which captured stage lost a specific quote. Paste the source, the retrieved chunks as a JSON array of strings (best rank first), and the final context sent to the model. Track one exact phrase per line.','Source text','Retrieved chunks (JSON)','Final model context','Evidence phrases','Check evidence','Load example','Not found in source','Not found in any chunk or final context','Found only in final context: review','Found in retrieval, missing from final context','Found in retrieval and final context','Matching chunk ranks','Case-sensitive; ignores differences in whitespace. Checks each chunk separately. Snapshots must come from the same run. A hit does not verify meaning, relevance or what the model used. Nothing is uploaded.','Fill in all four fields. Use [] for zero retrieved chunks.','Use a JSON array of up to 200 strings.','Limit: 250,000 characters per field; up to 40 phrases of 300 characters each.','Remove duplicate phrases.'],
    ar: ['تتبّع الأدلة في RAG','اعرف في أي مرحلة يختفي اقتباس من البيانات التي سجلتها. الصق المصدر والمقاطع المسترجعة كمصفوفة JSON من النصوص (الأعلى ترتيبًا أولًا)، والسياق النهائي المرسل للنموذج. ضع عبارة حرفية واحدة في كل سطر.','النص المصدر','المقاطع المسترجعة (JSON)','السياق النهائي للنموذج','عبارات الأدلة','افحص الأدلة','حمّل مثالًا','غير موجودة في المصدر','غير موجودة في أي مقطع أو في السياق النهائي','موجودة في السياق النهائي فقط: راجعها','موجودة في المقاطع وتغيب عن السياق النهائي','موجودة في المقاطع والسياق النهائي','ترتيب المقاطع المطابقة','يراعي حالة الأحرف ويتجاهل اختلافات المسافات. يفحص كل مقطع على حدة. يجب أن تكون البيانات من نفس التشغيل. التطابق لا يثبت المعنى أو الصلة أو ما استخدمه النموذج. لا تُرفع البيانات.','املأ الحقول الأربعة. استخدم [] إذا لم تُسترجع أي مقاطع.','استخدم مصفوفة JSON تحتوي على ٢٠٠ نص بحد أقصى.','الحد ٢٥٠٬٠٠٠ حرف لكل حقل و٤٠ عبارة، كل منها حتى ٣٠٠ حرف.','احذف العبارات المكررة.'],
    fr: ['Suivi des preuves RAG','Repérez où une citation disparaît. Collez la source, les extraits récupérés en tableau JSON de chaînes (meilleur rang en premier) et le contexte envoyé au modèle. Saisissez une phrase exacte par ligne.','Texte source','Extraits récupérés (JSON)','Contexte final du modèle','Phrases à retrouver','Vérifier les extraits','Charger un exemple','Introuvable dans la source','Introuvable dans les extraits et le contexte final','Présent seulement dans le contexte final : à vérifier','Présent dans les extraits, absent du contexte final','Présent dans les extraits et le contexte final','Rangs des extraits trouvés','Sensible à la casse ; ignore les différences d’espacement. Les extraits sont vérifiés séparément. Utilisez les données d’une même exécution. Un résultat ne prouve ni le sens, ni la pertinence, ni l’utilisation par le modèle. Rien n’est envoyé.','Remplissez les quatre champs. Utilisez [] si aucun extrait n’a été récupéré.','Utilisez un tableau JSON de 200 chaînes au maximum.','Limite : 250 000 caractères par champ ; 40 phrases de 300 caractères maximum.','Supprimez les doublons.'],
    de: ['RAG-Belegprüfung','Finde heraus, in welchem aufgezeichneten Schritt ein Zitat fehlt. Füge den Quelltext, die abgerufenen Ausschnitte als JSON-Array aus Textwerten (bester Rang zuerst) und den ans Modell gesendeten Kontext ein. Gib je Zeile eine genaue Wortfolge an.','Quelltext','Abgerufene Ausschnitte (JSON)','Finaler Modellkontext','Wortfolgen zur Prüfung','Belege prüfen','Beispiel laden','Nicht in der Quelle gefunden','Fehlt in Ausschnitten und finalem Kontext','Nur im finalen Kontext gefunden: prüfen','In Ausschnitten gefunden, fehlt im finalen Kontext','In Ausschnitten und finalem Kontext gefunden','Ränge passender Ausschnitte','Groß- und Kleinschreibung wird beachtet, Leerraum vereinheitlicht. Jeder Ausschnitt wird einzeln geprüft. Nutze Daten desselben Durchlaufs. Ein Treffer beweist weder Bedeutung noch Relevanz oder Nutzung durch das Modell. Kein Upload.','Fülle alle vier Felder aus. Nutze [] für keine Ausschnitte.','Nutze ein JSON-Array mit höchstens 200 Textwerten.','Bis zu 250.000 Zeichen pro Feld und 40 Wortfolgen zu je 300 Zeichen.','Entferne doppelte Wortfolgen.'],
    zh: ['RAG 证据追踪','检查原文中的引文在哪个记录阶段消失。粘贴原文、检索片段（JSON 字符串数组，按排名从高到低）和发送给模型的最终上下文。每行填写一条原句或短语。','原文','检索片段（JSON）','最终模型上下文','要追踪的引文','检查引文','载入示例','原文中未找到','检索片段与最终上下文均未找到','仅在最终上下文中找到：请复核','检索片段有，最终上下文无','检索片段与最终上下文均找到','匹配片段的排名','区分大小写，忽略空白差异。逐个片段检查。请使用同一次运行的记录。匹配无法证明含义、相关性或模型实际使用了它。不会上传内容。','请填写四个字段。没有检索片段时使用 []。','请输入最多含 200 个字符串的 JSON 数组。','每个字段限 250,000 字符；最多 40 条短语，每条不超过 300 字符。','请移除重复短语。'],
    hi: ['RAG में साक्ष्य की जाँच','देखें कि कोई उद्धरण किस दर्ज चरण में गायब हुआ। स्रोत पाठ, खोज से मिले अंशों की JSON सूची (सबसे अच्छा रैंक पहले) और मॉडल को भेजा गया अंतिम संदर्भ चिपकाएँ। हर पंक्ति में एक सटीक वाक्यांश लिखें।','स्रोत पाठ','खोज से मिले अंश (JSON)','मॉडल का अंतिम संदर्भ','साक्ष्य के वाक्यांश','साक्ष्य जाँचें','उदाहरण भरें','स्रोत में नहीं मिला','किसी अंश या अंतिम संदर्भ में नहीं मिला','सिर्फ अंतिम संदर्भ में मिला: समीक्षा करें','खोज में मिला, अंतिम संदर्भ में नहीं','खोज और अंतिम संदर्भ दोनों में मिला','मेल खाने वाले अंशों के रैंक','बड़े और छोटे अक्षर अलग माने जाते हैं; खाली जगह का अंतर अनदेखा होता है। हर अंश अलग जाँचा जाता है। एक ही रन की जानकारी इस्तेमाल करें। मिलान से अर्थ, प्रासंगिकता या मॉडल द्वारा उपयोग साबित नहीं होता। कुछ भी अपलोड नहीं होता।','चारों फ़ील्ड भरें। कोई अंश नहीं मिला हो तो [] लिखें।','अधिकतम 200 स्ट्रिंग वाला JSON ऐरे दें।','हर फ़ील्ड में 250,000 वर्ण तक; 300 वर्ण वाले अधिकतम 40 वाक्यांश।','दोहराए गए वाक्यांश हटाएँ।'],
    ko: ['RAG 근거 추적','기록된 단계 중 인용문이 어디서 사라졌는지 확인하세요. 원문, 검색된 텍스트 조각(JSON 문자열 배열, 높은 순위부터), 모델에 보낸 최종 컨텍스트를 붙여넣으세요. 추적할 정확한 구절은 한 줄에 하나씩 입력하세요.','원문','검색된 텍스트 조각 (JSON)','최종 모델 컨텍스트','근거 구절','근거 확인','예제 불러오기','원문에서 찾을 수 없음','검색 조각과 최종 컨텍스트에 없음','최종 컨텍스트에만 있음: 검토','검색 조각에 있으나 최종 컨텍스트에 없음','검색 조각과 최종 컨텍스트에 모두 있음','일치하는 조각의 순위','대소문자를 구분하고 공백 차이는 무시합니다. 조각을 개별 검사합니다. 한 번의 실행에서 얻은 데이터를 사용하세요. 일치는 의미, 관련성, 모델이 사용했는지 여부를 증명하지 않습니다. 업로드하지 않습니다.','네 항목을 모두 입력하세요. 검색 조각이 없으면 []를 사용하세요.','최대 200개의 문자열을 담은 JSON 배열을 사용하세요.','각 필드 최대 250,000자, 추적 구절 최대 40개 및 구절당 300자.','중복 구절을 제거하세요.']
  };
  // Button, phrase counts, and the explanation shown with a completed check.
  const nextLabels = {
    en: ['Continue to handoff audit', 'Phrases to carry: {n}. Skipped: {s}.', 'Carry the final model context and phrases found literally on one of its lines. Paste the next summary in the handoff audit to see what survived.'],
    ar: ['تابع إلى مراجعة ملخص تسليم العمل', 'عبارات ستُنقل: {n}. عبارات مستبعدة: {s}.', 'ننقل السياق النهائي للنموذج والعبارات الموجودة حرفيًا في أحد سطوره. الصق الملخص التالي في أداة المراجعة لمعرفة ما بقي منه.'],
    fr: ['Passer à l’audit de transmission', 'Phrases à transférer : {n}. Ignorées : {s}.', 'Transférez le contexte final et les phrases présentes mot pour mot sur une de ses lignes. Collez le résumé suivant dans l’audit pour vérifier ce qui reste.'],
    de: ['Weiter zur Übergabeprüfung', 'Zu übernehmende Wortfolgen: {n}. Übersprungen: {s}.', 'Übernimm den finalen Modellkontext und die Wortfolgen, die dort wörtlich in einer Zeile stehen. Füge die nächste Zusammenfassung in der Übergabeprüfung ein.'],
    zh: ['继续检查上下文交接', '将带入的短语：{n}。跳过：{s}。', '带入模型最终上下文及在其任一行逐字出现的短语。将下一份摘要粘贴到交接检查中，查看保留了哪些信息。'],
    hi: ['संदर्भ सौंपने की जाँच पर जाएँ', 'साथ जाने वाले वाक्यांश: {n}। छोड़े गए: {s}।', 'मॉडल का अंतिम संदर्भ और उसकी किसी एक पंक्ति में ठीक वैसे ही मौजूद वाक्यांश साथ ले जाएँ। आगे क्या बचा, यह देखने के लिए अगला सारांश जाँच में चिपकाएँ।'],
    ko: ['인수인계 점검으로 계속', '가져올 구절: {n}개. 제외: {s}개.', '모델의 최종 컨텍스트와 그 안의 한 줄에 그대로 있는 구절을 가져옵니다. 다음 요약을 점검 도구에 붙여넣고 무엇이 남았는지 확인하세요.']
  };
  const demos = {
    "en": [
      "Return within 14 days.",
      "Applies to unused items only.",
      "Gift cards are excluded."
    ],
    "ar": [
      "يمكن الإرجاع خلال ١٤ يومًا.",
      "الشرط: السلع غير المستعملة فقط.",
      "بطاقات الهدايا مستثناة."
    ],
    "fr": [
      "Retour sous 14 jours.",
      "Articles inutilisés uniquement.",
      "Cartes cadeaux exclues."
    ],
    "de": [
      "Rückgabe innerhalb von 14 Tagen.",
      "Nur unbenutzte Ware.",
      "Geschenkkarten sind ausgeschlossen."
    ],
    "zh": [
      "14 天内可退货。",
      "仅限未使用商品。",
      "礼品卡不适用。"
    ],
    "hi": [
      "14 दिनों के भीतर वापसी करें।",
      "केवल बिना इस्तेमाल का सामान।",
      "गिफ़्ट कार्ड शामिल नहीं हैं।"
    ],
    "ko": [
      "14일 이내 반품할 수 있습니다.",
      "미사용 상품만 해당합니다.",
      "기프트 카드는 제외됩니다."
    ]
  };
  root.DevRagUI = (lang, el, openHandoff) => {
    const s = translations[lang] || translations.en, api = root.DevRagEvidence;
    const ids = ['rag-evidence-source','rag-evidence-chunks','rag-evidence-context','rag-evidence-pins'];
    const inputs = ids.map((id, i) => el('textarea', { id, class: 'dt', dir: i === 1 ? 'ltr' : 'auto', rows: 4, maxlength: api.MAX, spellcheck: 'false', autocomplete: 'off' }));
    const live = el('p', { class: 'muted', role: 'status' }), results = el('div', { id: 'rag-evidence-results' });
    const codes = ['source','notRetrieved','finalOnly','lost','present'];
    const next = nextLabels[lang] || nextLabels.en;
    const explanation = el('p', { class: 'muted', id: 'rag-handoff-explanation' });
    const continueButton = el('button', { id: 'rag-handoff-continue', type: 'button', text: next[0], 'aria-describedby': explanation.id });
    const workflow = el('div', { id: 'rag-handoff-workflow' }, [el('div', { class: 'dtrow' }, [continueButton]), explanation]);
    let transfer;
    continueButton.addEventListener('click', () => {
      if (transfer) openHandoff(transfer.context, transfer.pins);
    });
    const clear = () => {
      live.textContent = ''; results.replaceChildren();
      transfer = null; workflow.hidden = true; continueButton.disabled = true;
    };
    clear();
    function run() {
      clear();
      const outcome = api.audit(...inputs.map(i => i.value));
      if (outcome.error) { live.textContent = s[{required:15,chunks:16,size:17,duplicates:18}[outcome.error]]; return; }
      live.textContent = codes.map((code, i) => [s[8+i], outcome.rows.filter(r => r.status === code).length]).filter(pair => pair[1]).map(([label, count]) => label + ': ' + count.toLocaleString(lang)).join(' · ');
      const context = inputs[2].value, pins = api.handoffPins(context, outcome.rows);
      transfer = pins.length ? { context, pins } : null;
      continueButton.disabled = !transfer;
      explanation.textContent = next[1].replace('{n}', pins.length.toLocaleString(lang)).replace('{s}', (outcome.rows.length - pins.length).toLocaleString(lang)) + ' ' + next[2];
      workflow.hidden = false;
      results.appendChild(el('ol', {}, outcome.rows.map(row => el('li', {}, [
        el('strong', { text: s[8 + codes.indexOf(row.status)] }), el('blockquote', { dir: 'auto', text: row.pin }),
        el('div', { class: 'muted', text: s[13] + ': ' + (row.ranks.map(n => n.toLocaleString(lang)).join(', ') || '∅') })
      ]))));
    }
    function example() {
      const pins = demos[lang] || demos.en;
      inputs[0].value = pins.join(' ');
      inputs[1].value = JSON.stringify([pins[0] + ' ' + pins[1]], null, 2);
      inputs[2].value = pins[0];
      inputs[3].value = pins.join('\n'); run();
    }
    inputs.forEach(input => input.addEventListener('input', clear));
    return [el('h2', { text:s[0] }), el('p', { text:s[1] }), ...inputs.flatMap((input, i) => [el('label', {class:'rag-evidence-label', for:ids[i], text:s[2+i]}),input]), el('div', {class:'dtrow'}, [el('button',{id:'rag-evidence-run',type:'button',text:s[6],onclick:run}), el('button',{id:'rag-evidence-demo',type:'button',text:s[7],onclick:example})]),el('p',{class:'muted',text:s[14]}),live,workflow,results];
  };
})(window);
