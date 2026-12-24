import { TestBed } from '@angular/core/testing';
import type { ContentAsset } from '@localess/model';
import { vi } from 'vitest';

import { LocalessAssetService } from '../services/asset.service';
import { AssetPipe } from './asset.pipe';

describe('AssetPipe', () => {
  const asset: ContentAsset = { kind: 'asset', uri: 'images/logo.png' } as ContentAsset;

  function createPipe(
    link = vi.fn().mockReturnValue('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/images/logo.png')
  ): AssetPipe {
    TestBed.configureTestingModule({
      providers: [AssetPipe, { provide: LocalessAssetService, useValue: { link } }],
    });
    return TestBed.inject(AssetPipe);
  }

  it('delegates to LocalessAssetService.link', () => {
    const link = vi.fn().mockReturnValue('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/images/logo.png');
    const pipe = createPipe(link);

    expect(pipe.transform(asset)).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/images/logo.png');
    expect(link).toHaveBeenCalledWith(asset, undefined);
  });

  it('forwards transform params', () => {
    const link = vi.fn().mockReturnValue('...');
    const pipe = createPipe(link);

    pipe.transform(asset, { w: 800, h: 600 });

    expect(link).toHaveBeenCalledWith(asset, { w: 800, h: 600 });
  });
});
