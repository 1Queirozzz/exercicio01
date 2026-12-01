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
import { FinalizarConsultaDto } from './dto/finalizar-consulta.dto.js';
import { FilterConsultaDto } from './dto/filter-consulta.dto.js';
import { UpdateConsultaDto } from './dto/update-consulta.dto.js';
import { Consulta } from './schema/consultaschema.js';
import { Paciente } from '../paciente/schema/pacienteschema.js';

@Injectable()
export class ConsultaService {
  private readonly logger = new Logger(ConsultaService.name);

  constructor(
    @InjectModel(Consulta.name)
    private readonly consultaModel: Model<Consulta>,
    @InjectModel(Paciente.name)
    private readonly pacienteModel: Model<Paciente>,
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

  async update(id: string, updateConsultaDto: UpdateConsultaDto) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID da consulta é inválido');
    }

    try {
      const consulta = await this.consultaModel
        .findByIdAndUpdate(id, { $set: updateConsultaDto }, {
          new: true,
          runValidators: true,
        })
        .exec();
      if (!consulta) {
        throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
      }

      return consulta;
    } catch (error: unknown) {
      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação da consulta: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  async finalizar(id: string, dto: FinalizarConsultaDto = {}) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID da consulta é inválido');
    }

    const consulta = await this.consultaModel.findById(id).exec();
    if (!consulta) {
      throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
    }
    if (consulta.status !== 'Agendada') {
      throw new BadRequestException(
        'Apenas consultas agendadas podem ser finalizadas',
      );
    }

    const update = {
      $set: {
        status: 'Realizada',
        ...(dto.observacoesMedicas !== undefined
          ? { observacoesMedicas: dto.observacoesMedicas }
          : {}),
      },
    };
    const finalizedConsulta = await this.consultaModel
      .findOneAndUpdate({ _id: id, status: 'Agendada' }, update, {
        new: true,
        runValidators: true,
      })
      .exec();

    if (!finalizedConsulta) {
      const currentConsulta = await this.consultaModel.findById(id).exec();
      if (!currentConsulta) {
        throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
      }

      throw new BadRequestException(
        'Apenas consultas agendadas podem ser finalizadas',
      );
    }

    await this.pacienteModel
      .findByIdAndUpdate(consulta.pacienteId, {
        $inc: { totalConsultasRealizadas: 1 },
      })
      .exec();

    return finalizedConsulta;
  }

  async cancelar(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID da consulta é inválido');
    }

    const consulta = await this.consultaModel.findById(id).exec();
    if (!consulta) {
      throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
    }
    if (consulta.status === 'Realizada') {
      throw new BadRequestException(
        'Não é possível cancelar um atendimento já finalizado',
      );
    }

    const cancelledConsulta = await this.consultaModel
      .findOneAndUpdate(
        { _id: id, status: { $ne: 'Realizada' } },
        { $set: { status: 'Cancelada', deletedAt: new Date() } },
        { new: true, runValidators: true },
      )
      .exec();

    if (!cancelledConsulta) {
      const currentConsulta = await this.consultaModel.findById(id).exec();
      if (!currentConsulta) {
        throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
      }

      throw new BadRequestException(
        'Não é possível cancelar um atendimento já finalizado',
      );
    }

    return cancelledConsulta;
  }

  async remove(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID da consulta é inválido');
    }

    const consulta = await this.consultaModel.findById(id).exec();
    if (!consulta) {
      throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
    }
    if (consulta.status !== 'Cancelada') {
      throw new BadRequestException(
        'Cancele a consulta antes de removê-la fisicamente',
      );
    }

    const consultaRemovida = await this.consultaModel
      .findByIdAndDelete(id)
      .exec();
    if (!consultaRemovida) {
      throw new NotFoundException(`Consulta com ID ${id} não encontrada`);
    }
  }
}
