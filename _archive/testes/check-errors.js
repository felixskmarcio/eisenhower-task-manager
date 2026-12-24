import { chromium } from 'playwright';

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    page.on('console', msg => {
        if (msg.type() === 'error') {
            console.log(`[Browser Error] ${msg.text()}`);
        }
    });

    page.on('pageerror', exception => {
        console.log(`[Uncaught Exception] ${exception}`);
    });

    try {
        await page.goto('http://localhost:5000', { waitUntil: 'domcontentloaded', timeout: 10000 });
        console.log("Page loaded. Waiting 3 seconds...");
        await page.waitForTimeout(3000);
    } catch (err) {
        console.log(`Error on 5000: ${err}`);
    }

    await browser.close();
    console.log("Done checking 5000");
})();
