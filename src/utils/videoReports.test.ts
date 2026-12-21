import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VIDEO_REPORT_REASON_OPTIONS,
  buildWhatsappReportUrl,
  formatReportEpisodeLabel,
  getReportReasonLabel,
  isValidReportReason,
  validateVideoReportInput,
} from './videoReports';

describe('videoReports', () => {
  it('exposes all report reasons with non-empty Portuguese labels and descriptions', () => {
    assert.ok(VIDEO_REPORT_REASON_OPTIONS.length >= 6);
    for (const opt of VIDEO_REPORT_REASON_OPTIONS) {
      assert.equal(isValidReportReason(opt.id), true);
      assert.ok(opt.label.trim().length > 0);
      assert.ok(opt.description.trim().length > 0);
      assert.equal(getReportReasonLabel(opt.id), opt.label);
    }
    assert.equal(isValidReportReason('invalid_reason'), false);
  });

  it('formats episode labels cleanly and caps length at 120 chars', () => {
    assert.equal(formatReportEpisodeLabel(null), '');
    assert.equal(
      formatReportEpisodeLabel({ season: 'Temporada 1', episode: 'E03', title: 'O Reencontro' }),
      'Temporada 1 · E03 · O Reencontro'
    );
    assert.ok(
      formatReportEpisodeLabel({
        season: 'Temporada 1',
        title: 'x'.repeat(200),
      }).length <= 120
    );
  });

  it('validates report payloads and requires details when reason is other', () => {
    const okResult = validateVideoReportInput({
      clipId: 'clip-abc123',
      clipTitle: 'Close',
      productionType: 'filme',
      reason: 'wrong_video',
      details: 'Está passando outro filme',
    });
    assert.equal(okResult.ok, true);
    if (okResult.ok) {
      assert.equal(okResult.data.reason, 'wrong_video');
      assert.equal(okResult.data.details, 'Está passando outro filme');
    }

    const otherEmpty = validateVideoReportInput({
      clipId: 'clip-abc123',
      clipTitle: 'Close',
      productionType: 'filme',
      reason: 'other',
      details: '  ',
    });
    assert.equal(otherEmpty.ok, false);

    const badId = validateVideoReportInput({
      clipId: 'bad/id with spaces',
      clipTitle: 'Close',
      productionType: 'filme',
      reason: 'no_audio',
    });
    assert.equal(badId.ok, false);
  });

  it('builds a safe WhatsApp fallback URL when configured', () => {
    assert.equal(
      buildWhatsappReportUrl({
        baseUrl: 'javascript:alert(1)',
        clipTitle: 'Close',
        reason: 'no_subtitles',
      }),
      null
    );
    const waUrl = buildWhatsappReportUrl({
      baseUrl: 'https://wa.me/5511999999999',
      clipTitle: 'Tenho Que Morrer Todas as Noites',
      episodeLabel: 'Temporada 1 · E02',
      reason: 'no_audio',
      details: 'Mudo depois de 5 minutos',
    });
    assert.ok(waUrl && waUrl.includes('https://wa.me/5511999999999?text='));
    assert.ok(decodeURIComponent(waUrl!).includes('Sem áudio ou áudio com problema'));
  });
});
