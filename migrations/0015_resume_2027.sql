-- Résumé of 2027-01-01 (adds the portfolio link). Only replaces the file set by 0008, never one chosen in the editor.
UPDATE profile SET resume = '/files/vishesh-gupta-resume-2027.pdf' WHERE id = 1 AND resume = '/files/vishesh-gupta-sde-resume.pdf';
