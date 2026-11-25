import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { PacienteService } from './paciente.service.js';
import { Paciente } from './schema/pacienteschema.js';

describe('PacienteService', () => {
  let service: PacienteService;
  const pacienteModel = {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PacienteService,
        { provide: getModelToken(Paciente.name), useValue: pacienteModel },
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
});
