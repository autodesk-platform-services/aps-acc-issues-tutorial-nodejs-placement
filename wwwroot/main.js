import { refreshTable, initTableTabs } from './table.js';
import { initTree } from './sidebar.js';
import { initViewer } from './viewer.js';

/** Filled when the user starts "create issue with placement" from the Viewer flow. */
window.pendingIssue = {
    title: '',
    issueSubtypeId: '',
    status: '',
};

const login = document.getElementById('login');
try {
    const resp = await fetch('/api/auth/profile');
    if (resp.ok) {
        const user = await resp.json();
        login.innerText = `Logout (${user.name})`;
        login.onclick = () => {
            const iframe = document.createElement('iframe');
            iframe.style.visibility = 'hidden';
            iframe.src = 'https://accounts.autodesk.com/Authentication/LogOut';
            document.body.appendChild(iframe);
            iframe.onload = () => {
                window.location.replace('/api/auth/logout');
                document.body.removeChild(iframe);
            };
        }
        initTree('#tree', (accountId, projectId) => {
            refreshTable(accountId.replace('b.', ''), projectId.replace('b.', ''));
        });
        await initTableTabs();
        window.viewer = await initViewer(document.getElementById('preview'));
    } else {
        login.innerText = 'Login';
        login.onclick = () => window.location.replace('/api/auth/login');
    }
    login.style.visibility = 'visible';
} catch (err) {
    alert('Could not initialize the application. See console for more details.');
    console.error(err);
}
