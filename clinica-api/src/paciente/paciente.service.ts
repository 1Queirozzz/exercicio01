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
import { CreatePacienteDto } from './dto/create-paciente.dto.js';
import { FilterPacienteDto } from './dto/filter-paciente.dto.js';
import { UpdatePacienteDto } from './dto/update-paciente.dto.js';
import { Paciente } from './schema/pacienteschema.js';

@Injectable()
export class PacienteService {
  private readonly logger = new Logger(PacienteService.name);

  constructor(
    @InjectModel(Paciente.name)
    private readonly pacienteModel: Model<Paciente>,
    @InjectModel(Consulta.name)
    private readonly consultaModel: Model<Consulta>,
  ) {}

  async create(createPacienteDto: CreatePacienteDto) {
    try {
      return await this.pacienteModel.create(createPacienteDto);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        this.logger.warn('Tentativa de cadastrar CPF duplicado');
        throw new ConflictException('CPF já cadastrado');
      }

      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação do paciente: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      this.logger.error(
        'Falha ao criar paciente',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  findAll(filterDto: FilterPacienteDto) {
    const filter = {
      ativo: true,
      ...(filterDto.convenio ? { convenio: filterDto.convenio } : {}),
      ...(filterDto.nome
        ? {
            nome: {
              $regex: filterDto.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
              $options: 'i' as const,
            },
          }
        : {}),
    };

    const page = filterDto.page ?? 1;
    const limit = filterDto.limit ?? 10;
    const sortBy = filterDto.sortBy ?? 'createdAt';
    const sortOrder = filterDto.sortOrder === 'asc' ? 1 : -1;

    return this.pacienteModel
      .find(filter)
      .select('-__v')
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();
  }

  async findOne(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do paciente é inválido');
    }

    const paciente = await this.pacienteModel
      .findById(id)
      .select('-__v')
      .exec();
    if (!paciente) {
      throw new NotFoundException(`Paciente com ID ${id} não encontrado`);
    }

    return paciente;
  }

  async update(id: string, updatePacienteDto: UpdatePacienteDto) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do paciente é inválido');
    }

    try {
      const paciente = await this.pacienteModel
        .findByIdAndUpdate(id, { $set: updatePacienteDto }, {
          new: true,
          runValidators: true,
        })
        .exec();
      if (!paciente) {
        throw new NotFoundException(`Paciente com ID ${id} não encontrado`);
      }

      return paciente;
    } catch (error: unknown) {
      if (error instanceof mongoose.Error.ValidationError) {
        this.logger.warn(`Validação do paciente: ${error.message}`);
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  async reativar(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do paciente é inválido');
    }

    const paciente = await this.pacienteModel
      .findByIdAndUpdate(id, { $set: { ativo: true } }, { new: true })
      .exec();
    if (!paciente) {
      throw new NotFoundException(`Paciente com ID ${id} não encontrado`);
    }

    return paciente;
  }

  async remove(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('O ID do paciente é inválido');
    }

    const paciente = await this.pacienteModel.findById(id).exec();
    if (!paciente) {
      throw new NotFoundException(`Paciente com ID ${id} não encontrado`);
    }

    const consultaAgendada = await this.consultaModel
      .findOne({ pacienteId: id, status: 'Agendada' })
      .exec();
    if (consultaAgendada) {
      throw new BadRequestException(
        'Não é possível desativar paciente com consultas agendadas',
      );
    }

    const pacienteDesativado = await this.pacienteModel
      .findByIdAndUpdate(id, { $set: { ativo: false } })
      .exec();
    if (!pacienteDesativado) {
      throw new NotFoundException(`Paciente com ID ${id} não encontrado`);
    }
  }
}
