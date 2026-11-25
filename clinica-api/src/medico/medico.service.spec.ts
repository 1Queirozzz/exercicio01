import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { MedicoService } from './medico.service.js';
import { Medico } from './schema/medicoschema.js';

describe('MedicoService', () => {
  let service: MedicoService;
  const medicoModel = {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicoService,
        { provide: getModelToken(Medico.name), useValue: medicoModel },
      ],
    }).compile();

    service = module.get<MedicoService>(MedicoService);
  });

  it('creates a doctor', async () => {
    const dto = {
      crm: '12345',
      nome: 'Dr. João',
      especialidade: 'Cardiologia',
      valorConsulta: 150,
    };
    const created = { _id: '507f1f77bcf86cd799439011', ...dto };
    medicoModel.create.mockResolvedValue(created);

    await expect(service.create(dto)).resolves.toBe(created);
    expect(medicoModel.create).toHaveBeenCalledWith(dto);
  });

  it('lists doctors', async () => {
    const doctors = [{ nome: 'Dr. João' }];
    const query = {
      select: vi.fn(),
      sort: vi.fn(),
      skip: vi.fn(),
      limit: vi.fn(),
      exec: vi.fn().mockResolvedValue(doctors),
    };
    query.select.mockReturnValue(query);
    query.sort.mockReturnValue(query);
    query.skip.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    medicoModel.find.mockReturnValue(query);

    await expect(
      service.findAll({
        especialidade: 'Cardiologia',
        minValor: 100,
        maxValor: 300,
        page: 2,
        limit: 5,
        sortBy: 'valorConsulta',
        sortOrder: 'asc',
      }),
    ).resolves.toBe(doctors);
    expect(medicoModel.find).toHaveBeenCalledWith({
      especialidade: 'Cardiologia',
      valorConsulta: { $gte: 100, $lte: 300 },
    });
    expect(query.select).toHaveBeenCalledWith('-__v');
    expect(query.sort).toHaveBeenCalledWith({ valorConsulta: 1 });
    expect(query.skip).toHaveBeenCalledWith(5);
    expect(query.limit).toHaveBeenCalledWith(5);
  });

  it('finds a doctor by ID', async () => {
    const doctor = { nome: 'Dr. João' };
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(doctor),
    };
    query.select.mockReturnValue(query);
    medicoModel.findById.mockReturnValue(query);

    await expect(service.findOne('507f1f77bcf86cd799439011')).resolves.toBe(doctor);
    expect(query.select).toHaveBeenCalledWith('-__v');
  });

  it('rejects invalid and missing doctor IDs', async () => {
    await expect(service.findOne('invalid')).rejects.toBeInstanceOf(BadRequestException);
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(null),
    };
    query.select.mockReturnValue(query);
    medicoModel.findById.mockReturnValue(query);
    await expect(
      service.findOne('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
