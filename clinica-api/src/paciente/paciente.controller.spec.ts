import { Test, TestingModule } from '@nestjs/testing';
import { PacienteController } from './paciente.controller.js';
import { PacienteService } from './paciente.service.js';

describe('PacienteController', () => {
  let controller: PacienteController;
  const pacienteService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PacienteController],
      providers: [{ provide: PacienteService, useValue: pacienteService }],
    }).compile();

    controller = module.get<PacienteController>(PacienteController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns the created patient location', async () => {
    const paciente = { id: '507f1f77bcf86cd799439011' };
    const response: Pick<import('express').Response, 'location'> = {
      location: vi.fn(),
    };
    pacienteService.create.mockResolvedValue(paciente);

    await expect(
      controller.create(
        { cpf: '12345678900', nome: 'Ana', idade: 30 },
        response,
      ),
    ).resolves.toBe(paciente);
    expect(response.location).toHaveBeenCalledWith(
      '/pacientes/507f1f77bcf86cd799439011',
    );
  });
});
