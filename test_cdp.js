const CDP = require('chrome-remote-interface');
const http = require('http');

const CAPTURE_SCRIPT = `(() => {
        for (const sheet of document.styleSheets) {
            try {
                for (const rule of sheet.cssRules) {
                    rules.push(rule.cssText);
                }
            } catch (e) { }
        }

        return {
            htmlLength: clone.outerHTML.length,
            cssLength: rules.join('\\n').length
        };
    } catch (e) {
        return { error: e.toString() };
    }
})()`;

(async function() {
    try {
        const listData = await new Promise((resolve, reject) => {
            http.get('http://127.0.0.1:9000/json/list', res => {
                let data = '';
                res.on('data', c => data += c);
                res.on('end', () => resolve(JSON.parse(data)));
            }).on('error', reject);
        });

        const target = listData.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
        if (!target) {
            console.log('No target found');
            return;
        }

        const client = await CDP({ target: target.webSocketDebuggerUrl });
        await client.Runtime.enable();

        const { result, exceptionDetails } = await client.Runtime.evaluate({
            expression: CAPTURE_SCRIPT,
            returnByValue: true
        });

        if (exceptionDetails) {
            console.log('Exception:', exceptionDetails);
        } else {
            console.log('Result:', result);
        }

        await client.close();
    } catch (err) {
        console.error('Error:', err);
    }
})();
