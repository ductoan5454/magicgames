import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { SearchService } from './search.service';
import { ZodPipe } from '../common/zod.pipe';
import { slugSchema } from '../games/games.controller';

const SearchSchema = z.object({
  q: z.string().max(200).default(''),
  category: slugSchema.optional(),
  mobile: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

@ApiTags('search')
@Controller('v1/search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  find(@Query(new ZodPipe(SearchSchema)) q: z.infer<typeof SearchSchema>) { return this.search.search(q.q, q); }

  @Get('suggest')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  suggest(@Query('q') q = '') { return this.search.suggest(String(q).slice(0, 100)); }

  @Get('trending')
  trending() { return this.search.trendingQueries(); }
}
