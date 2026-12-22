-- Point the site at the résumé uploaded to file storage. Never replaces one that is already set in the editor.
UPDATE profile SET resume = '/files/vishesh-gupta-resume.pdf' WHERE id = 1 AND (resume IS NULL OR resume = '');
