(function (root) {
  'use strict';
  // title, help, inputs, controls, outcomes, line labels, limits, sample entries
  const labels = {
    en: ['Context handoff audit','Check what survived an AI summary or a handoff to another agent. Paste the original and the handoff, then enter one exact phrase or line to track per row.', 'Original text','Handoff or summary','Phrases or lines to track','Load example','Check handoff','Download line numbers (JSON)','Whole line found','Mentioned inline: review','Not found: review','Not found in original','Original lines','Handoff lines','Literal and case-sensitive; ignores outer spaces. This cannot check meaning, negation, or paraphrases. Text is not uploaded, and the download includes counts and line numbers, not your text.','Fill in all three fields.','Use up to 250,000 characters per field and 40 pins of 300 characters each.','Remove duplicate pins.','Run the tests with pnpm test.','Do not change the public API.','The build is pinned to Node 22.','The build is pinned to Node 22. Run pnpm test when done.'],
    ar: ['مراجعة ملخص تسليم العمل','راجع ما بقي من التفاصيل بعد تلخيص جلسة ذكاء اصطناعي أو تسليمها لوكيل آخر. الصق النص الأصلي والملخص، ثم اكتب عبارة حرفية أو سطرًا واحدًا في كل سطر لتتبعه.','النص الأصلي','ملخص تسليم العمل','عبارات أو سطور للتتبع','حمّل مثالًا','راجع الملخص','نزّل أرقام السطور (JSON)','السطر موجود بالكامل','مذكورة داخل سطر: راجعها','لم نجد العبارة: راجعها','غير موجودة في النص الأصلي','سطور النص الأصلي','سطور الملخص','تطابق حرفي يراعي حالة الأحرف ويتجاهل المسافات الطرفية. لا يتحقق من المعنى أو النفي أو إعادة الصياغة. النص لا يُرفع، والتنزيل يحتوي على الأعداد وأرقام السطور فقط.','املأ الحقول الثلاثة.','الحد ٢٥٠٬٠٠٠ حرف لكل حقل و٤٠ عبارة، كل منها حتى ٣٠٠ حرف.','احذف العبارات المكررة.','شغّل الاختبارات بأمر pnpm test.','لا تغيّر واجهة البرمجة العامة.','إصدار البناء محدد على Node 22.','إصدار البناء محدد على Node 22. شغّل pnpm test بعد الانتهاء.'],
    fr: ['Audit de transmission du contexte','Vérifiez ce qui reste dans un résumé ou un transfert entre agents. Collez les deux textes, puis indiquez une phrase exacte ou une ligne à suivre par ligne.','Texte original','Résumé ou transfert','Phrases ou lignes à suivre','Charger un exemple','Vérifier le transfert','Télécharger les numéros de ligne (JSON)','Ligne entière trouvée','Mention dans une ligne : à vérifier','Introuvable : à vérifier','Introuvable dans le texte original','Lignes du texte original','Lignes du transfert','Comparaison littérale sensible à la casse, sans les espaces aux extrémités. Ne vérifie ni le sens, ni la négation, ni les reformulations. Aucun texte envoyé ; le fichier contient les nombres et numéros de ligne, pas les textes.','Remplissez les trois champs.','Limite : 250 000 caractères par champ ; 40 phrases de 300 caractères maximum.','Supprimez les doublons.','Lancez les tests avec pnpm test.','Ne modifiez pas l’API publique.','La compilation utilise Node 22.','La compilation utilise Node 22. Lancez pnpm test à la fin.'],
    de: ['Kontextübergabe prüfen','Prüfe, welche Details in einer KI-Zusammenfassung oder Übergabe erhalten geblieben sind. Füge beide Texte ein und gib je Zeile eine genaue Wortfolge oder Textzeile an.','Originaltext','Übergabe oder Zusammenfassung','Zu prüfende Wortfolgen oder Zeilen','Beispiel laden','Übergabe prüfen','Zeilennummern herunterladen (JSON)','Ganze Zeile gefunden','In einer Zeile erwähnt: prüfen','Nicht gefunden: prüfen','Nicht im Original gefunden','Zeilen im Original','Zeilen in der Übergabe','Wörtlicher, groß- und kleinschreibungssensitiver Vergleich, ohne Randabstände. Bedeutung, Verneinung und Umschreibungen werden nicht geprüft. Nichts wird hochgeladen; der Download enthält nur Anzahlen und Zeilennummern.','Fülle alle drei Felder aus.','Bis zu 250.000 Zeichen pro Feld und 40 Einträge zu je 300 Zeichen.','Entferne doppelte Einträge.','Führe die Tests mit pnpm test aus.','Ändere die öffentliche API nicht.','Der Build nutzt fest Node 22.','Der Build nutzt fest Node 22. Führe am Ende pnpm test aus.'],
    zh: ['上下文交接检查','检查 AI 摘要或任务交接保留了哪些信息。粘贴原文和交接文本，然后每行填写一条要追踪的原句或短语。','原文','交接文本或摘要','要追踪的原句或短语','载入示例','检查交接','下载行号（JSON）','整行匹配','在行内提及：请复核','未找到：请复核','原文中未找到','原文行号','交接文本行号','区分大小写并忽略首尾空格。不会判断含义、否定或改写。文本不会上传；下载仅含统计与行号，不含文本。','请填写全部三个字段。','每个字段限 250,000 字符；最多 40 条，每条不超过 300 字符。','请移除重复条目。','使用 pnpm test 运行测试。','不要更改公开 API。','构建固定使用 Node 22。','构建固定使用 Node 22。完成后运行 pnpm test。'],
    hi: ['संदर्भ सौंपने की जाँच','देखें कि AI सारांश या दूसरे एजेंट को काम सौंपते समय कौन सी बातें बचीं। दोनों पाठ चिपकाएँ, फिर हर पंक्ति में जाँचने के लिए एक सटीक वाक्यांश या पंक्ति लिखें।','मूल पाठ','सौंपा गया पाठ या सारांश','जाँचने के लिए वाक्यांश या पंक्तियाँ','उदाहरण भरें','जाँच करें','पंक्ति संख्याएँ डाउनलोड करें (JSON)','पूरी पंक्ति मिली','पंक्ति में उल्लेख मिला: समीक्षा करें','नहीं मिला: समीक्षा करें','मूल पाठ में नहीं मिला','मूल पाठ की पंक्तियाँ','सौंपे गए पाठ की पंक्तियाँ','सटीक मिलान होता है, बड़े और छोटे अक्षर अलग माने जाते हैं, किनारों की खाली जगह हटती है। अर्थ, नकार या बदले हुए शब्दों की जाँच नहीं होती। पाठ अपलोड नहीं होता; फ़ाइल में केवल गिनती और पंक्ति संख्याएँ हैं।','तीनों फ़ील्ड भरें।','हर फ़ील्ड में 250,000 वर्ण तक; 300 वर्ण वाले अधिकतम 40 वाक्यांश।','दोहराए गए वाक्यांश हटाएँ।','pnpm test से टेस्ट चलाएँ।','सार्वजनिक API न बदलें।','बिल्ड के लिए Node 22 तय है।','बिल्ड के लिए Node 22 तय है। अंत में pnpm test चलाएँ।'],
    ko: ['컨텍스트 인수인계 점검','AI 요약이나 다른 에이전트에 전달한 내용에 무엇이 남았는지 확인하세요. 원문과 인수인계 내용을 붙여넣고 추적할 정확한 구절이나 문장을 한 줄에 하나씩 입력하세요.','원문','인수인계 또는 요약','추적할 구절 또는 문장','예제 불러오기','인수인계 점검','줄 번호 다운로드 (JSON)','줄 전체가 일치','줄 안에 언급됨: 검토','찾을 수 없음: 검토','원문에서 찾을 수 없음','원문 줄 번호','인수인계 줄 번호','대소문자를 구분하고 양끝 공백은 무시합니다. 의미, 부정 표현, 바꿔 쓴 표현은 검사하지 않습니다. 텍스트는 업로드하지 않으며 다운로드에는 개수와 줄 번호만 들어갑니다.','세 항목을 모두 입력하세요.','각 필드 최대 250,000자, 추적 항목 최대 40개 및 항목당 300자.','중복 항목을 제거하세요.','pnpm test로 테스트를 실행하세요.','공개 API를 바꾸지 마세요.','빌드에는 Node 22를 사용합니다.','빌드에는 Node 22를 사용합니다. 끝나면 pnpm test를 실행하세요.']
  };
  const importLabels = {
    en: ['Replace the current handoff draft? This will clear its summary.', 'Loaded the final model context and matching phrases. Paste your next summary, then check the handoff.'],
    ar: ['هل تريد استبدال مسودة المراجعة الحالية؟ سيُمسح ملخصها.', 'تم تحميل السياق النهائي للنموذج والعبارات المطابقة. الصق ملخصك التالي ثم افحصه.'],
    fr: ['Remplacer le brouillon actuel ? Son résumé sera effacé.', 'Contexte final et phrases correspondantes chargés. Collez le résumé suivant, puis vérifiez le transfert.'],
    de: ['Den aktuellen Entwurf ersetzen? Seine Zusammenfassung wird geleert.', 'Finaler Kontext und passende Wortfolgen geladen. Füge die nächste Zusammenfassung ein und prüfe die Übergabe.'],
    zh: ['替换当前交接草稿？其中的摘要将被清空。', '已载入最终上下文和匹配短语。请粘贴下一份摘要，再检查交接。'],
    hi: ['मौजूदा मसौदा बदलें? उसका सारांश मिट जाएगा।', 'अंतिम संदर्भ और मेल खाने वाले वाक्यांश लोड हो गए हैं। अगला सारांश चिपकाएँ, फिर जाँच करें।'],
    ko: ['현재 초안을 바꾸시겠습니까? 기존 요약은 지워집니다.', '최종 컨텍스트와 일치하는 구절을 불러왔습니다. 다음 요약을 붙여넣고 인수인계를 점검하세요.']
  };
  root.DevHandoffUI = function (lang, el) {
    const s = labels[lang] || labels.en, api = root.DevHandoff;
    const ids = ['handoff-original', 'handoff-summary', 'handoff-pins'];
    const inputs = ids.map((id, i) => el('textarea', { id, class: 'dt', dir: 'auto', rows: i === 2 ? 4 : 5, maxlength: api.MAX_TEXT, spellcheck: 'false', autocomplete: 'off' }));
    const result = el('div', { id: 'handoff-results' });
    const live = el('p', { class: 'muted', role: 'status' });
    const download = el('button', { id: 'handoff-export', type: 'button', text: s[7] });
    const statusKeys = ['exact', 'inline', 'missing', 'unverified'];
    let current = null;
    function reset() {
      current = null;
      download.disabled = true;
      live.textContent = '';
      result.replaceChildren();
    }
    function lineRef(label, hit) {
      const fmt = (arr, count) => arr.map(n => n.toLocaleString(lang)).join(', ') + (count > arr.length ? ' … (' + count.toLocaleString(lang) + ')' : '');
      return el('div', { class: 'muted', text: label + ': ' + (hit.exact || hit.inline ? [hit.exact && fmt(hit.exactLines, hit.exact), hit.inline && '~ ' + fmt(hit.inlineLines, hit.inline)].filter(Boolean).join(' | ') : '∅') });
    }
    function run() {
      reset();
      const audit = api.audit(...inputs.map(i => i.value));
      if (audit.error) {
        live.textContent = s[{ required: 15, size: 16, pinLimit: 16, duplicates: 17 }[audit.error]];
        return;
      }
      current = audit;
      download.disabled = false;
      live.textContent = statusKeys.map((key, i) => s[8 + i] + ': ' + audit.counts[key].toLocaleString(lang)).join(' · ');
      const list = el('ol');
      audit.rows.forEach(row => {
        list.appendChild(el('li', {}, [
          el('strong', { text: s[8 + statusKeys.indexOf(row.status)] }),
          el('blockquote', { dir: 'auto', text: row.pin }),
          lineRef(s[12], row.source), lineRef(s[13], row.target)
        ]));
      });
      result.appendChild(list);
    }
    download.addEventListener('click', () => {
      if (!current) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(api.report(current), null, 2) + '\n'], { type: 'application/json' }));
      const a = el('a', { href: url, download: 'handoff-audit.json' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
    inputs.forEach(i => i.addEventListener('input', reset));
    reset();
    const example = el('button', { type: 'button', text: s[5], onclick: () => {
      inputs[0].value = [s[18], s[19], s[20]].join('\n');
      inputs[1].value = s[20] + '\n' + s[21].replace(s[20], '').trim();
      inputs[2].value = ['pnpm test', s[19], s[20]].join('\n');
      run();
    } });
    function importContext(context, pins) {
      const [confirmLabel, readyLabel] = importLabels[lang] || importLabels.en;
      const pinText = pins.join('\n');
      if (inputs[0].value === context && inputs[2].value === pinText) return true;
      if (inputs.some(i => i.value !== '') && !root.confirm(confirmLabel)) return false;
      inputs[0].value = context;
      inputs[1].value = '';
      inputs[2].value = pinText;
      reset();
      live.textContent = readyLabel;
      return true;
    }
    const nodes = [el('h2', { text: s[0] }), el('p', { text: s[1] }),
      ...inputs.flatMap((input, i) => [el('label', { class: 'handoff-label', for: ids[i], text: s[2 + i] }), input]),
      el('div', { class: 'dtrow' }, [el('button', { type: 'button', id: 'handoff-run', text: s[6], onclick: run }), example, download]),
      el('p', { class: 'muted', text: s[14] }), live, result];
    return { nodes, importContext };
  };
})(window);
