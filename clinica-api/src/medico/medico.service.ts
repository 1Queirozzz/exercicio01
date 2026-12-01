import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { isObjectIdOrHexString, Model } from 'mongoose';
import { Consulta } from '../consulta/schema/consultaschema.js';
import { CreateMedicoDto } from './dto/create-medico.dto.js';
import { FilterMedicoDto } from './dto/filter-medico.dto.js';
import { UpdateMedicoDto } from './dto/update-medico.dto.js';
import { Medico } from './schema/medicoschema.js';

@Injectable()
export class MedicoService {
  private readonly logger = new Logger(MedicoService.name);

  constructor(
    @InjectModel(Medico.name)
    private readonly medicoModel: Model<Medico>,
    @InjectModel(Consulta.name)
    private readonly consultaModel: Model<Consulta>,
  ) {}

  async create(createMedicoDto: CreateMedicoDto) {
    try {
      return await this.medicoModel.create(createMedicoDto);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        this.logger.warn('Tentativa de cadastrar CRM duplicado');
        throw new ConflictException('CRM já cadastrado');
      }

      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação do médico: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      this.logger.error(
        'Falha ao criar médico',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  findAll(filterDto: FilterMedicoDto) {
    const valorConsulta: { $gte?: number; $lte?: number } = {};
    if (filterDto.minValor !== undefined || filterDto.maxValor !== undefined) {
      if (filterDto.minValor !== undefined) {
        valorConsulta.$gte = filterDto.minValor;
      }
      if (filterDto.maxValor !== undefined) {
        valorConsulta.$lte = filterDto.maxValor;
      }
    }
    const filter = {
      ...(filterDto.especialidade
        ? { especialidade: filterDto.especialidade }
        : {}),
      ...(Object.keys(valorConsulta).length > 0 ? { valorConsulta } : {}),
    };

    const page = filterDto.page ?? 1;
    const limit = filterDto.limit ?? 10;
    const sortBy = filterDto.sortBy ?? 'createdAt';
    const sortOrder = filterDto.sortOrder === 'asc' ? 1 : -1;

    return this.medicoModel
      .find(filter)
      .select('-__v')
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();
  }

  async findOne(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do médico é inválido');
    }

    const medico = await this.medicoModel.findById(id).select('-__v').exec();
    if (!medico) {
      throw new NotFoundException(`Médico com ID ${id} não encontrado`);
    }

    return medico;
  }

  async update(id: string, updateMedicoDto: UpdateMedicoDto) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do médico é inválido');
    }

    try {
      const medico = await this.medicoModel
        .findByIdAndUpdate(id, { $set: updateMedicoDto }, {
          new: true,
          runValidators: true,
        })
        .exec();
      if (!medico) {
        throw new NotFoundException(`Médico com ID ${id} não encontrado`);
      }

      if (
        updateMedicoDto.valorConsulta !== undefined &&
        updateMedicoDto.valorConsulta < 50
      ) {
        this.logger.warn(
          'Atenção: Valor de consulta abaixo do piso da clínica.',
        );
      }

      return medico;
    } catch (error: unknown) {
      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação do médico: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  async remove(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do médico é inválido');
    }

    const medico = await this.medicoModel.findById(id).exec();
    if (!medico) {
      throw new NotFoundException(`Médico com ID ${id} não encontrado`);
    }
    if (medico.protegido === true) {
      throw new BadRequestException(
        'Registro protegido do sistema não pode ser excluído',
      );
    }

    const consultaVinculada = await this.consultaModel
      .findOne({ medicoId: id })
      .exec();
    if (consultaVinculada) {
      throw new BadRequestException(
        'Médico possui histórico de atendimentos e não pode ser removido fisicamente',
      );
    }

    const medicoRemovido = await this.medicoModel.findByIdAndDelete(id).exec();
    if (!medicoRemovido) {
      throw new NotFoundException(`Médico com ID ${id} não encontrado`);
    }
  }
}
