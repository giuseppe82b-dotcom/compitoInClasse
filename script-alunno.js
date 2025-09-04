document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('fileInput');
    const domandeContainer = document.getElementById('domandeContainer');
    const domandeList = document.getElementById('domandeList');
    const consegnaBtn = document.getElementById('consegnaBtn');
    const feedbackContainer = document.getElementById('feedbackContainer');
    const correzioniDiv = document.getElementById('correzioni');
    const scaricaReportBtn = document.getElementById('scaricaReportBtn');

    let domande = {
        aperte: [],
        verofalso: [],
        multipla: [],
        completare: []
    };
    let risposteUtente = {};
    let domandeRandomizzate = [];
    let compitoConsegnato = false;
    let passwordHash = '';

    window.addEventListener('beforeunload', (event) => {
        if (!compitoConsegnato) {
            const messaggio = "Attenzione! Il tuo lavoro non è stato salvato. Sei sicuro di voler uscire?";
            event.preventDefault();
            event.returnValue = messaggio;
            return messaggio;
        }
    });

    const shuffleArray = (array) => {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    };

    const parseDomande = (text) => {
        const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        let currentType = null;
        let tempQuestion = null;
        domande = { aperte: [], verofalso: [], multipla: [], completare: [] };
        passwordHash = '';

        for (const line of lines) {
            if (line.startsWith('#PASSWORD:')) {
                passwordHash = line.replace('#PASSWORD:', '').trim();
                continue;
            } else if (line.startsWith('#')) {
                currentType = line.substring(1).toLowerCase();
            } else {
                const parts = line.split('|');
                let testo = parts[0];
                let imgUrl = null;

                const imgMatch = parts.find(p => p.startsWith('IMMAGINEURL:'));
                if (imgMatch) {
                    imgUrl = imgMatch.replace('IMMAGINEURL:', '');
                }

                if (currentType === 'aperte') {
                    domande.aperte.push({ testo: testo, imgUrl });
                } else if (currentType === 'verofalso') {
                    const risposta = parts[parts.length - 1];
                    domande.verofalso.push({ testo: testo, imgUrl, rispostaCorretta: risposta.trim() });
                } else if (currentType === 'multichoice') {
                    if (line.includes('CORRETTA') || line.includes('ERRATA')) {
                        const [opzione, stato] = line.split('|');
                        tempQuestion.opzioni.push(opzione.trim());
                        if (stato.trim() === 'CORRETTA') {
                            tempQuestion.rispostaCorretta = opzione.trim();
                        }
                    } else {
                        if (tempQuestion) {
                            domande.multipla.push(tempQuestion);
                        }
                        tempQuestion = { testo: testo, imgUrl, opzioni: [], rispostaCorretta: '' };
                    }
                } else if (currentType === 'completa') {
                    if (line.startsWith('PAROLE_CHIAVE:')) {
                        domande.completare[domande.completare.length - 1].paroleChiave = line.replace('PAROLE_CHIAVE:', '').split(',').map(p => p.trim());
                    } else {
                        if (tempQuestion) {
                            domande.multipla.push(tempQuestion);
                            tempQuestion = null;
                        }
                        domande.completare.push({ testo: testo, imgUrl });
                    }
                }
            }
        }
        if (tempQuestion) {
            domande.multipla.push(tempQuestion);
        }
    };

    const renderDomande = () => {
        domandeList.innerHTML = '';
        domandeRandomizzate = [];

        const pool = [];
        if (domande.verofalso.length > 0) pool.push('verofalso');
        if (domande.multipla.length > 0) pool.push('multipla');
        if (domande.completare.length > 0) pool.push('completare');
        shuffleArray(pool);

        if (domande.aperte.length > 0) {
            domande.aperte.forEach((d, index) => {
                const item = document.createElement('div');
                item.classList.add('domanda-item');
                
                let contentHTML = `<div class="domanda-content">`;
                contentHTML += `<div class="domanda-testo"><p>${d.testo}</p></div>`;
                if (d.imgUrl) {
                    contentHTML += `<div class="domanda-media"><img src="${d.imgUrl}" alt="Immagine della domanda"></div>`;
                }
                contentHTML += `</div>`;
                
                item.innerHTML = `<h3>Domanda Aperta #${index + 1}</h3>${contentHTML}<textarea class="risposta-aperta" rows="4" data-index="${index}"></textarea>`;
                domandeList.appendChild(item);
            });
            domandeList.innerHTML += '<hr>';
        }

        pool.forEach(type => {
            const domandeByType = domande[type];
            shuffleArray(domandeByType);
            
            domandeByType.forEach((d, index) => {
                const item = document.createElement('div');
                item.classList.add('domanda-item');
                
                let contentHTML = `<div class="domanda-content">`;
                contentHTML += `<div class="domanda-testo"><p>${d.testo}</p></div>`;
                if (d.imgUrl) {
                    contentHTML += `<div class="domanda-media"><img src="${d.imgUrl}" alt="Immagine della domanda"></div>`;
                }
                contentHTML += `</div>`;
                
                let inputHTML = '';
                if (type === 'verofalso') {
                    inputHTML = `
                        <ul class="options-list">
                            <li><label><input type="radio" name="verofalso-${index}" value="Vero"> Vero</label></li>
                            <li><label><input type="radio" name="verofalso-${index}" value="Falso"> Falso</label></li>
                        </ul>
                    `;
                    item.innerHTML = `<h3>Vero o Falso</h3>${contentHTML}${inputHTML}`;
                } else if (type === 'multipla') {
                    shuffleArray(d.opzioni);
                    let optionsHtml = d.opzioni.map(opt => `
                        <li>
                            <label>
                                <input type="radio" name="multipla-${index}" value="${opt}"> ${opt}
                            </label>
                        </li>
                    `).join('');
                    inputHTML = `<ul class="options-list">${optionsHtml}</ul>`;
                    item.innerHTML = `<h3>Risposta Multipla</h3>${contentHTML}${inputHTML}`;
                } else if (type === 'completare') {
                    const parti = d.testo.split('*');
                    let innerHtml = '';
                    parti.forEach((part, i) => {
                        innerHtml += part;
                        if (i < parti.length - 1) {
                            innerHtml += `<input type="text" class="input-completa" data-index="${index}" data-part="${i}">`;
                        }
                    });
                    inputHTML = `<div class="testo-da-completare">${innerHtml}</div>`;
                    item.innerHTML = `<h3>Testo da Completare</h3>${contentHTML}${inputHTML}`;
                }
                
                domandeList.appendChild(item);
                domandeRandomizzate.push({ tipo: type, indiceOriginale: index });
            });
        });
    };

    const raccogliRisposte = () => {
        risposteUtente = {
            aperte: [],
            verofalso: [],
            multipla: [],
            completare: []
        };
        
        document.querySelectorAll('.risposta-aperta').forEach(textarea => {
            risposteUtente.aperte.push(textarea.value.trim());
        });

        domandeRandomizzate.forEach((item, index) => {
            if (item.tipo === 'verofalso') {
                const risposta = document.querySelector(`input[name="verofalso-${item.indiceOriginale}"]:checked`)?.value || 'Nessuna risposta';
                risposteUtente.verofalso.push(risposta);
            } else if (item.tipo === 'multipla') {
                const risposta = document.querySelector(`input[name="multipla-${item.indiceOriginale}"]:checked`)?.value || 'Nessuna risposta';
                risposteUtente.multipla.push(risposta);
            } else if (item.tipo === 'completare') {
                const inputs = document.querySelectorAll(`.input-completa[data-index="${item.indiceOriginale}"]`);
                let risposte = [];
                inputs.forEach(input => risposte.push(input.value.trim()));
                risposteUtente.completare.push(risposte);
            }
        });
    };

    const generaReport = () => {
        const reportHTML = [];
        if (domande.aperte.length > 0) {
            reportHTML.push('<div class="report-section"><h3>Domande Aperte</h3>');
            domande.aperte.forEach((d, index) => {
                reportHTML.push(`
                    <div class="report-item">
                        <p><strong>Domanda:</strong> ${d.testo}</p>
                        <p><strong>La tua risposta:</strong> ${risposteUtente.aperte[index] || 'Nessuna risposta'}</p>
                        <p class="status">Verrà corretta dall'insegnante.</p>
                    </div>
                `);
            });
            reportHTML.push('</div>');
        }
        if (domande.verofalso.length > 0) {
            reportHTML.push('<div class="report-section"><h3>Domande Vero o Falso</h3>');
            domande.verofalso.forEach((d, index) => {
                const isCorretto = risposteUtente.verofalso[index] === d.rispostaCorretta;
                const statusClass = isCorretto ? 'corretto' : 'sbagliato';
                reportHTML.push(`
                    <div class="report-item ${statusClass}">
                        <p><strong>Domanda:</strong> ${d.testo}</p>
                        <p><strong>La tua risposta:</strong> ${risposteUtente.verofalso[index]}</p>
                        <p><strong>Risposta corretta:</strong> ${d.rispostaCorretta}</p>
                        <p class="status ${statusClass}">${isCorretto ? 'Corretto' : 'Sbagliato'}</p>
                    </div>
                `);
            });
            reportHTML.push('</div>');
        }
        if (domande.multipla.length > 0) {
            reportHTML.push('<div class="report-section"><h3>Domande a Risposta Multipla</h3>');
            domande.multipla.forEach((d, index) => {
                const isCorretto = risposteUtente.multipla[index] === d.rispostaCorretta;
                const statusClass = isCorretto ? 'corretto' : 'sbagliato';
                reportHTML.push(`
                    <div class="report-item ${statusClass}">
                        <p><strong>Domanda:</strong> ${d.testo}</p>
                        <p><strong>La tua risposta:</strong> ${risposteUtente.multipla[index]}</p>
                        <p><strong>Risposta corretta:</strong> ${d.rispostaCorretta}</p>
                        <p class="status ${statusClass}">${isCorretto ? 'Corretto' : 'Sbagliato'}</p>
                    </div>
                `);
            });
            reportHTML.push('</div>');
        }
        if (domande.completare.length > 0) {
            reportHTML.push('<div class="report-section"><h3>Testo da Completare</h3>');
            domande.completare.forEach((d, index) => {
                const risposte = risposteUtente.completare[index];
                let isCorretto = true;
                if (d.paroleChiave) {
                    risposte.forEach((risposta, i) => {
                        if (risposta.toLowerCase() !== d.paroleChiave[i].toLowerCase()) {
                            isCorretto = false;
                        }
                    });
                } else {
                    isCorretto = 'Correzione manuale richiesta.';
                }
                const statusClass = isCorretto === true ? 'corretto' : (isCorretto === false ? 'sbagliato' : '');
                reportHTML.push(`
                    <div class="report-item ${statusClass}">
                        <p><strong>Testo:</strong> ${d.testo.replace(/\*/g, '______')}</p>
                        <p><strong>Le tue parole:</strong> ${risposte.join(', ')}</p>
                        ${isCorretto === true ? '<p class="status corretto">Tutte le parole sono corrette.</p>' : ''}
                        ${isCorretto === false ? `<p class="status sbagliato">Alcune parole sono sbagliate. Parole corrette: ${d.paroleChiave.join(', ')}</p>` : ''}
                        ${isCorretto === 'Correzione manuale richiesta.' ? `<p class="status">Verrà corretto dall'insegnante.</p>` : ''}
                    </div>
                `);
            });
            reportHTML.push('</div>');
        }
        return reportHTML.join('');
    };

    const handleDownload = () => {
        if (passwordHash) {
            const passwordUtente = prompt("Inserisci la password per scaricare il report:");
            if (passwordUtente === null) return;
            
            const passwordHashUtente = btoa(passwordUtente);
            if (passwordHashUtente !== passwordHash) {
                alert("Password errata. Il file verrà scaricato vuoto.");
                const blob = new Blob([""], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'report_vuoto.doc';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                return;
            }
        }
        
        const htmlDoc = `
            <!DOCTYPE html>
            <html lang="it">
            <head>
                <meta charset="UTF-8">
                <title>Report Compito in Classe</title>
                <style>
                    body { font-family: sans-serif; line-height: 1.6; }
                    h1, h2, h3 { color: #2c3e50; }
                    .report-section { margin-bottom: 2em; border-bottom: 1px solid #d4e0ea; padding-bottom: 1em; }
                    .report-item { background-color: #f8fcfd; padding: 1em; border-radius: 8px; margin-bottom: 1em; border: 1px solid #d4e0ea; }
                    .report-item.corretto { border-color: #2ecc71; background-color: #e8f9f0; }
                    .report-item.sbagliato { border-color: #e74c3c; background-color: #fcecec; }
                    .status { font-weight: bold; font-size: 1.1em; }
                    .status.corretto { color: #2ecc71; }
                    .status.sbagliato { color: #e74c3c; }
                </style>
            </head>
            <body>
                <h1>Report Compito in Classe</h1>
                ${correzioniDiv.innerHTML}
            </body>
            </html>
        `;

        const blob = new Blob([htmlDoc], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'report_compito.doc';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    fileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target.result;
            parseDomande(text);
            renderDomande();
            domandeContainer.style.display = 'block';
        };
        reader.readAsText(file);
    });

    consegnaBtn.addEventListener('click', () => {
        compitoConsegnato = true;
        raccogliRisposte();
        const reportHtml = generaReport();
        correzioniDiv.innerHTML = reportHtml;
        feedbackContainer.style.display = 'block';
        domandeContainer.style.display = 'none';
    });

    scaricaReportBtn.addEventListener('click', handleDownload);
});