import { spawn } from 'child_process';
import { chromium } from 'playwright';

(async () => {
    // Start the dev server
    const server = spawn('npm', ['run', 'dev'], {
        cwd: 'e:\\Projetos em Dev\\eisenhower-task-manager',
        shell: true
    });

    let port = 5173;

    // Wait for the server to output the URL
    await new Promise((resolve) => {
        server.stdout.on('data', (data) => {
            const output = data.toString();
            console.log(`[Vite] ${output}`);
            const match = output.match(/http:\/\/localhost:(\d+)/);
            if (match) {
                port = parseInt(match[1], 10);
                resolve();
            }
        });
        server.stderr.on('data', (data) => {
            console.error(`[Vite Error] ${data.toString()}`);
        });
    });

    console.log(`Server detected on port ${port}. Launching browser...`);

    // Wait a bit more for the server to be fully ready
    await new Promise(r => setTimeout(r, 2000));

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
        await page.goto(`http://localhost:${port}`, { waitUntil: 'load', timeout: 30000 });
        console.log("Page loaded. Waiting 5 seconds for React errors...");
        await page.waitForTimeout(5000);
    } catch (err) {
        console.log(`Failed to load page: ${err}`);
    }

    await browser.close();
    server.kill('SIGINT');
    console.log("Finished.");
    process.exit(0);
})();
