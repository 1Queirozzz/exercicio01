import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { PacienteService } from './paciente.service.js';
import { Paciente } from './schema/pacienteschema.js';
import { Consulta } from '../consulta/schema/consultaschema.js';

describe('PacienteService', () => {
  let service: PacienteService;
  const pacienteModel = {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  };
  const consultaModel = {
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PacienteService,
        { provide: getModelToken(Paciente.name), useValue: pacienteModel },
        { provide: getModelToken(Consulta.name), useValue: consultaModel },
      ],
    }).compile();

    service = module.get<PacienteService>(PacienteService);
  });

  it('creates a patient', async () => {
    const dto = { cpf: '12345678900', nome: 'Ana', idade: 30 };
    const created = { _id: '507f1f77bcf86cd799439011', ...dto };
    pacienteModel.create.mockResolvedValue(created);

    await expect(service.create(dto)).resolves.toBe(created);
    expect(pacienteModel.create).toHaveBeenCalledWith(dto);
  });

  it('lists patients', async () => {
    const patients = [{ nome: 'Ana' }];
    const query = {
      select: vi.fn(),
      sort: vi.fn(),
      skip: vi.fn(),
      limit: vi.fn(),
      exec: vi.fn().mockResolvedValue(patients),
    };
    query.select.mockReturnValue(query);
    query.sort.mockReturnValue(query);
    query.skip.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    pacienteModel.find.mockReturnValue(query);

    await expect(
      service.findAll({
        convenio: 'Unimed',
        nome: 'ana.*',
        page: 2,
        limit: 5,
        sortBy: 'nome',
        sortOrder: 'asc',
      }),
    ).resolves.toBe(patients);
    expect(pacienteModel.find).toHaveBeenCalledWith({
      ativo: true,
      convenio: 'Unimed',
      nome: { $regex: 'ana\\.\\*', $options: 'i' },
    });
    expect(query.select).toHaveBeenCalledWith('-__v');
    expect(query.sort).toHaveBeenCalledWith({ nome: 1 });
    expect(query.skip).toHaveBeenCalledWith(5);
    expect(query.limit).toHaveBeenCalledWith(5);
  });

  it('finds a patient by ID', async () => {
    const patient = { nome: 'Ana' };
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(patient),
    };
    query.select.mockReturnValue(query);
    pacienteModel.findById.mockReturnValue(query);

    await expect(service.findOne('507f1f77bcf86cd799439011')).resolves.toBe(patient);
    expect(query.select).toHaveBeenCalledWith('-__v');
  });

  it('rejects invalid and missing patient IDs', async () => {
    await expect(service.findOne('invalid')).rejects.toBeInstanceOf(BadRequestException);
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(null),
    };
    query.select.mockReturnValue(query);
    pacienteModel.findById.mockReturnValue(query);
    await expect(
      service.findOne('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates a patient without replacing other fields', async () => {
    const patient = { nome: 'Ana', idade: 31 };
    const query = { exec: vi.fn().mockResolvedValue(patient) };
    pacienteModel.findByIdAndUpdate.mockReturnValue(query);

    await expect(
      service.update('507f1f77bcf86cd799439011', { idade: 31 }),
    ).resolves.toBe(patient);
    expect(pacienteModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $set: { idade: 31 } },
      { new: true, runValidators: true },
    );
  });

  it('reactivates a patient by ID, including an inactive one', async () => {
    const patient = { nome: 'Ana', ativo: true };
    const query = { exec: vi.fn().mockResolvedValue(patient) };
    pacienteModel.findByIdAndUpdate.mockReturnValue(query);

    await expect(
      service.reativar('507f1f77bcf86cd799439011'),
    ).resolves.toBe(patient);
    expect(pacienteModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $set: { ativo: true } },
      { new: true },
    );
  });

  it('returns not found when reactivating a missing patient', async () => {
    const query = { exec: vi.fn().mockResolvedValue(null) };
    pacienteModel.findByIdAndUpdate.mockReturnValue(query);

    await expect(
      service.reativar('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('soft-deletes a patient without scheduled consultations', async () => {
    const patientFindQuery = {
      exec: vi.fn().mockResolvedValue({ _id: '507f1f77bcf86cd799439011' }),
    };
    const consultationFindQuery = { exec: vi.fn().mockResolvedValue(null) };
    const updateQuery = { exec: vi.fn().mockResolvedValue({ ativo: false }) };
    pacienteModel.findById.mockReturnValue(patientFindQuery);
    consultaModel.findOne.mockReturnValue(consultationFindQuery);
    pacienteModel.findByIdAndUpdate.mockReturnValue(updateQuery);

    await expect(
      service.remove('507f1f77bcf86cd799439011'),
    ).resolves.toBeUndefined();
    expect(consultaModel.findOne).toHaveBeenCalledWith({
      pacienteId: '507f1f77bcf86cd799439011',
      status: 'Agendada',
    });
    expect(pacienteModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $set: { ativo: false } },
    );
  });

  it('rejects soft-deleting a patient with scheduled consultations', async () => {
    const patientFindQuery = {
      exec: vi.fn().mockResolvedValue({ _id: '507f1f77bcf86cd799439011' }),
    };
    const consultationFindQuery = {
      exec: vi.fn().mockResolvedValue({ status: 'Agendada' }),
    };
    pacienteModel.findById.mockReturnValue(patientFindQuery);
    consultaModel.findOne.mockReturnValue(consultationFindQuery);

    await expect(
      service.remove('507f1f77bcf86cd799439011'),
    ).rejects.toThrow(
      'Não é possível desativar paciente com consultas agendadas',
    );
    expect(pacienteModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('returns not found when soft-deleting a missing patient', async () => {
    pacienteModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });

    await expect(
      service.remove('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
