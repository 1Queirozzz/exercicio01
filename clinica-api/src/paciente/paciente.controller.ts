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
import { CreatePacienteDto } from './dto/create-paciente.dto.js';
import { FilterPacienteDto } from './dto/filter-paciente.dto.js';
import { PacienteService } from './paciente.service.js';

@Controller('pacientes')
export class PacienteController {
  constructor(private readonly pacienteService: PacienteService) {}

  @Post()
  async create(
    @Body() createPacienteDto: CreatePacienteDto,
    @Res({ passthrough: true }) response: Pick<Response, 'location'>,
  ) {
    const paciente = await this.pacienteService.create(createPacienteDto);
    response.location(`/pacientes/${paciente.id}`);
    return paciente;
  }

  @Get()
  findAll(@Query() filter: FilterPacienteDto) {
    return this.pacienteService.findAll(filter);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.pacienteService.findOne(id);
  }
}
