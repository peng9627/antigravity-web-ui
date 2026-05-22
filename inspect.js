const CDP = require('chrome-remote-interface');
async function run() {
    try {
        const client = await CDP({ port: 9000 });
        const { Runtime } = client;
        const EXPRESSION = `(() => {
            const dropdown = Array.from(document.querySelectorAll('*')).find(n => n.innerText && n.innerText.includes('Gemini 3.5 Flash') && n.innerText.includes('Model'));
            if (!dropdown) return "Not found";
            
            return {
                tagName: dropdown.tagName,
                id: dropdown.id,
                className: dropdown.className,
                attributes: Array.from(dropdown.attributes).map(a => a.name + '="' + a.value + '"')
            };
        })()`;
        const { result } = await Runtime.evaluate({ expression: EXPRESSION, returnByValue: true });
        console.log("Dropdown Data:", result.value);
        client.close();
    } catch (err) { console.error(err); }
}
run();
