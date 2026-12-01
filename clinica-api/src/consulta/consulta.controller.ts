import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CreateConsultaDto } from './dto/create-consulta.dto.js';
import { FinalizarConsultaDto } from './dto/finalizar-consulta.dto.js';
import { FilterConsultaDto } from './dto/filter-consulta.dto.js';
import { UpdateConsultaDto } from './dto/update-consulta.dto.js';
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

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateConsultaDto: UpdateConsultaDto) {
    return this.consultaService.update(id, updateConsultaDto);
  }

  @Patch(':id/finalizar')
  finalizar(
    @Param('id') id: string,
    @Body() dto: FinalizarConsultaDto = {},
  ) {
    return this.consultaService.finalizar(id, dto);
  }

  @Patch(':id/cancelar')
  cancelar(@Param('id') id: string) {
    return this.consultaService.cancelar(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.consultaService.remove(id);
  }
}
