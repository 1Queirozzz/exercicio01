import { Test, TestingModule } from '@nestjs/testing';
import { ConsultaController } from './consulta.controller.js';
import { ConsultaService } from './consulta.service.js';

describe('ConsultaController', () => {
  let controller: ConsultaController;
  const consultaService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsultaController],
      providers: [{ provide: ConsultaService, useValue: consultaService }],
    }).compile();

    controller = module.get<ConsultaController>(ConsultaController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns the created consultation location', async () => {
    const consulta = { id: '507f1f77bcf86cd799439011' };
    const response: Pick<import('express').Response, 'location'> = {
      location: vi.fn(),
    };
    consultaService.create.mockResolvedValue(consulta);

    await expect(
      controller.create(
        {
          codigoAtendimento: 'ATD-001',
          pacientId: '507f1f77bcf86cd799439011',
          medicoId: '507f1f77bcf86cd799439012',
          valorCobrado: 150,
        },
        response,
      ),
    ).resolves.toBe(consulta);
    expect(response.location).toHaveBeenCalledWith(
      '/consultas/507f1f77bcf86cd799439011',
    );
  });
});
