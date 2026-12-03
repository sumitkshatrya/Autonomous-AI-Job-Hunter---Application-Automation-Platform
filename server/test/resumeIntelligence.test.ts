import { describe, it, expect } from 'vitest';
import { ResumeIntelligenceService } from '../src/services/ResumeIntelligenceService';

describe('Resume Intelligence ATS Analysis & PDF/DOCX Generation', () => {
  const service = new ResumeIntelligenceService();

  it('should compute accurate ATS keyword overlap and never invent missing keywords', () => {
    const resumeText = 'Full Stack Developer with React, Node.js, Express.js, MongoDB, and Git.';
    const jd = 'Looking for React, Node.js, TypeScript, Kubernetes, and MongoDB engineer.';

    const analysis = service.analyzeAtsAndQuality(
      resumeText,
      jd,
      ['React', 'Node.js', 'TypeScript', 'Kubernetes', 'MongoDB'],
      ['React', 'Node.js', 'MongoDB']
    );

    expect(analysis.matchedKeywords).toContain('React');
    expect(analysis.matchedKeywords).toContain('Node.js');
    expect(analysis.matchedKeywords).toContain('MongoDB');
    expect(analysis.missingKeywords).toContain('TypeScript');
    expect(analysis.missingKeywords).toContain('Kubernetes');
    expect(analysis.atsScore).toBeGreaterThan(0);
    expect(analysis.atsScore).toBeLessThan(100);
  });

  it('should never fall back to hardcoded personal names or GitHub handles when missing', () => {
    const sparseText = 'SUMMARY\nBackend Engineer skilled in Node.js and PostgreSQL.';
    const parsed = service.heuristicExtraction(sparseText);

    expect(parsed.fullName).not.toBe('Sumit Kumar');
    expect(parsed.currentLocation).not.toContain('Moradabad');
    expect(parsed.email).not.toBe('candidate@example.com');
  });

  it('should generate valid PDF and DOCX binary buffers from verified resume facts', async () => {
    const mockVersion: any = {
      tailoredHeadline: 'Full Stack Software Engineer',
      tailoredSummary: 'Experienced developer building React and Node.js applications.',
      highlightedSkills: ['React', 'Node.js', 'MongoDB'],
    };

    const details = {
      fullName: 'Alex Rivera',
      email: 'alex.rivera@example.com',
      phone: '+1 555-0100',
      location: 'Austin, TX',
      workHistory: [
        {
          company: 'Acme Tech',
          role: 'Software Developer',
          startDate: '2022-01',
          endDate: 'Present',
          current: true,
          description: 'Built REST APIs',
          achievements: ['Built REST APIs serving 10k users'],
          technologiesUsed: ['Node.js', 'MongoDB'],
        },
      ],
      education: [
        {
          institution: 'UT Austin',
          degree: 'B.S.',
          fieldOfStudy: 'Computer Science',
          startDate: '2018',
          endDate: '2022',
        },
      ],
    };

    const pdfBuf = await service.buildPdfBuffer(mockVersion, details);
    const docxBuf = await service.buildDocxBuffer(mockVersion, details);

    expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(pdfBuf.length).toBeGreaterThan(500);

    // DOCX is a ZIP container starting with 'PK'
    expect(docxBuf.subarray(0, 2).toString('utf8')).toBe('PK');
    expect(docxBuf.length).toBeGreaterThan(1000);
  });
});
