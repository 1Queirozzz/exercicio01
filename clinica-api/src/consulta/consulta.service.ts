import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { isObjectIdOrHexString, Model } from 'mongoose';
import { CreateConsultaDto } from './dto/create-consulta.dto.js';
import { FilterConsultaDto } from './dto/filter-consulta.dto.js';
import { Consulta } from './schema/consultaschema.js';

@Injectable()
export class ConsultaService {
  private readonly logger = new Logger(ConsultaService.name);

  constructor(
    @InjectModel(Consulta.name)
    private readonly consultaModel: Model<Consulta>,
  ) {}

  async create(createConsultaDto: CreateConsultaDto) {
    try {
      return await this.consultaModel.create(createConsultaDto);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        this.logger.warn('Tentativa de cadastrar código de atendimento duplicado');
        throw new ConflictException('Código de atendimento já cadastrado');
      }

      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação da consulta: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      this.logger.error(
        'Falha ao criar consulta',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  findAll(filterDto: FilterConsultaDto) {
    const valorCobrado: { $gte?: number; $lte?: number } = {};
    if (filterDto.minValor !== undefined || filterDto.maxValor !== undefined) {
      if (filterDto.minValor !== undefined) {
        valorCobrado.$gte = filterDto.minValor;
      }
      if (filterDto.maxValor !== undefined) {
        valorCobrado.$lte = filterDto.maxValor;
      }
    }
    const filter = {
      ...(filterDto.status ? { status: filterDto.status } : {}),
      ...(Object.keys(valorCobrado).length > 0 ? { valorCobrado } : {}),
    };

    const page = filterDto.page ?? 1;
    const limit = filterDto.limit ?? 10;
    const sortBy = filterDto.sortBy ?? 'createdAt';
    const sortOrder = filterDto.sortOrder === 'asc' ? 1 : -1;

    return this.consultaModel
      .find(filter)
      .select('-__v')
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();
  }

  async findOne(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID da consulta é inválido');
    }

    const consulta = await this.consultaModel
      .findById(id)
      .select('-__v')
      .exec();
    if (!consulta) {
      throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
    }

    return consulta;
  }
}
