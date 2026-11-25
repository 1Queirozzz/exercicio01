import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CreateConsultaDto } from './dto/create-consulta.dto.js';
import { FilterConsultaDto } from './dto/filter-consulta.dto.js';
import { ConsultaService } from './consulta.service.js';

@Controller('consultas')
export class ConsultaController {
  constructor(private readonly consultaService: ConsultaService) {}

  @Post()
  async create(
    @Body() createConsultaDto: CreateConsultaDto,
    @Res({ passthrough: true }) response: Pick<Response, 'location'>,
  ) {
    const consulta = await this.consultaService.create(createConsultaDto);
    response.location(`/consultas/${consulta.id}`);
    return consulta;
  }

  @Get()
  findAll(@Query() filter: FilterConsultaDto) {
    return this.consultaService.findAll(filter);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.consultaService.findOne(id);
  }
}
